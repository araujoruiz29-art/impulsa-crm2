import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOwnerOrAdmin } from "@/lib/workspace";
import {
  buildBackupPayload,
  emailBackupSnapshot,
  restoreBackupPayload,
  saveCloudBackupSnapshot,
} from "@/lib/backup-service";

// GET:
//  - ?cloud=1       -> list saved cloud snapshots (tenant-isolated for OWNER; all for SUPERADMIN)
//  - ?downloadId=X  -> download a saved cloud snapshot JSON (with ownership check)
//  - default / ?full=1 -> live export JSON
export async function GET(req: NextRequest) {
  const guard = await requireOwnerOrAdmin();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const isSuperAdmin = guard.session.role === "SUPERADMIN";
  const { searchParams } = new URL(req.url);
  const workspaceId = guard.workspaceId;

  const downloadId = (searchParams.get("downloadId") || "").trim();
  if (downloadId) {
    const snap = await prisma.cloudBackupSnapshot.findUnique({ where: { id: downloadId } });
    if (!snap) {
      return NextResponse.json({ error: "Respaldo en la nube no encontrado." }, { status: 404 });
    }
    if (!isSuperAdmin && snap.workspaceId !== workspaceId) {
      return NextResponse.json({ error: "Sin permiso para descargar este respaldo." }, { status: 403 });
    }
    const dateStr = snap.createdAt.toISOString().slice(0, 10);
    return new NextResponse(snap.payloadJson, {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="respaldo-nube-${snap.workspaceId}-${dateStr}.json"`,
        "Cache-Control": "no-store",
      },
    });
  }

  if (searchParams.get("cloud") === "1") {
    const snapshots = await prisma.cloudBackupSnapshot.findMany({
      where: isSuperAdmin ? { workspaceId: { in: [workspaceId, "ALL"] } } : { workspaceId },
      orderBy: { createdAt: "desc" },
      take: 15,
      select: {
        id: true,
        workspaceId: true,
        label: true,
        trigger: true,
        createdBy: true,
        sizeKb: true,
        countsJson: true,
        createdAt: true,
      },
    });
    return NextResponse.json({
      ok: true,
      snapshots: snapshots.map((s) => {
        let counts: Record<string, number> = {};
        try {
          counts = JSON.parse(s.countsJson || "{}");
        } catch {
          counts = {};
        }
        return {
          id: s.id,
          workspaceId: s.workspaceId,
          label: s.label,
          trigger: s.trigger,
          createdBy: s.createdBy,
          sizeKb: s.sizeKb,
          counts,
          createdAt: s.createdAt,
        };
      }),
    });
  }

  const fullMigration = searchParams.get("full") === "1" && isSuperAdmin;
  const { payload } = await buildBackupPayload({ workspaceId, fullMigration });

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="respaldo-${
        fullMigration ? "migracion-completa" : workspaceId
      }-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}

// POST: Save cloud snapshot, restore cloud snapshot, email snapshot, or restore uploaded JSON
export async function POST(req: NextRequest) {
  try {
    const guard = await requireOwnerOrAdmin();
    if (!guard.ok) {
      return NextResponse.json({ error: guard.error }, { status: guard.status });
    }
    const isSuperAdmin = guard.session.role === "SUPERADMIN";
    const activeWorkspaceId = guard.workspaceId;
    const data = await req.json();

    if (data?.action === "save_cloud_snapshot") {
      const fullMigration = Boolean(data.full) && isSuperAdmin;
      const result = await saveCloudBackupSnapshot({
        workspaceId: activeWorkspaceId,
        fullMigration,
        trigger: "MANUAL",
        createdBy: guard.session.email,
        label:
          typeof data.label === "string" && data.label.trim()
            ? data.label.trim()
            : fullMigration
            ? `Respaldo Maestro Nube (${new Date().toISOString().slice(0, 10)})`
            : `Respaldo Nube (${new Date().toISOString().slice(0, 10)})`,
      });
      return NextResponse.json(
        {
          ok: true,
          snapshot: result.snapshot,
          counts: result.counts,
          message: `☁️ Respaldo guardado en la nube (${result.sizeKb} KB · ${result.counts.clients} contactos, ${result.counts.conversations} chats, ${result.counts.quotes} proformas, ${result.counts.products} productos).`,
        },
        { status: 201 }
      );
    }

    if (data?.action === "restore_cloud_snapshot") {
      const snapshotId = String(data.snapshotId || "").trim();
      if (!snapshotId) {
        return NextResponse.json({ error: "Falta snapshotId." }, { status: 400 });
      }
      const snap = await prisma.cloudBackupSnapshot.findUnique({ where: { id: snapshotId } });
      if (!snap) {
        return NextResponse.json({ error: "Respaldo en la nube no encontrado." }, { status: 404 });
      }
      if (!isSuperAdmin && snap.workspaceId !== activeWorkspaceId) {
        return NextResponse.json({ error: "Sin permiso para restaurar este respaldo." }, { status: 403 });
      }
      const parsed = JSON.parse(snap.payloadJson);
      const counts = await restoreBackupPayload(parsed, { isSuperAdmin, activeWorkspaceId });
      return NextResponse.json({
        ok: true,
        counts,
        message: `✅ Respaldo en la nube "${snap.label}" restaurado correctamente.`,
      });
    }

    if (data?.action === "email_now") {
      const fullMigration = Boolean(data.full) && isSuperAdmin;
      const result = await emailBackupSnapshot({
        workspaceId: activeWorkspaceId,
        fullMigration,
        toEmail: typeof data.toEmail === "string" ? data.toEmail : undefined,
      });
      return NextResponse.json(result, { status: result.ok ? 200 : 400 });
    }

    if (!isSuperAdmin && data?.fullMigration) {
      return NextResponse.json(
        { error: "Solo el administrador principal puede restaurar migraciones multiempresa completas." },
        { status: 403 }
      );
    }

    const counts = await restoreBackupPayload(data, { isSuperAdmin, activeWorkspaceId });

    return NextResponse.json({
      ok: true,
      message: isSuperAdmin
        ? "Migración / restauración completada con éxito."
        : "Respaldo de tu empresa restaurado con éxito.",
      counts,
    });
  } catch (err) {
    console.error("Restore backup error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error restaurando respaldo JSON." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const guard = await requireOwnerOrAdmin();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const isSuperAdmin = guard.session.role === "SUPERADMIN";
  const { searchParams } = new URL(req.url);
  const id = (searchParams.get("id") || "").trim();
  if (!id) return NextResponse.json({ error: "Falta id." }, { status: 400 });
  const snap = await prisma.cloudBackupSnapshot.findUnique({ where: { id }, select: { workspaceId: true } });
  if (!snap) return NextResponse.json({ error: "Respaldo no encontrado." }, { status: 404 });
  if (!isSuperAdmin && snap.workspaceId !== guard.workspaceId) {
    return NextResponse.json({ error: "Sin permiso para eliminar este respaldo." }, { status: 403 });
  }
  await prisma.cloudBackupSnapshot.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
