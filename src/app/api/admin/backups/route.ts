import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/workspace";
import {
  emailBackupSnapshot,
  restoreBackupPayload,
  saveCloudBackupSnapshot,
} from "@/lib/backup-service";

// SaaS Cloud Backup Management API for /admin (PLATFORM_ADMIN & SUPERADMIN)
export async function GET(req: NextRequest) {
  const guard = await requireSuperAdmin();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const { searchParams } = new URL(req.url);
  const downloadId = (searchParams.get("downloadId") || "").trim();

  if (downloadId) {
    const snap = await prisma.cloudBackupSnapshot.findUnique({ where: { id: downloadId } });
    if (!snap) {
      return NextResponse.json({ error: "Respaldo no encontrado." }, { status: 404 });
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

  const snapshots = await prisma.cloudBackupSnapshot.findMany({
    orderBy: { createdAt: "desc" },
    take: 25,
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

export async function POST(req: NextRequest) {
  try {
    const guard = await requireSuperAdmin();
    if (!guard.ok) {
      return NextResponse.json({ error: guard.error }, { status: guard.status });
    }
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "create_cloud_snapshot");

    if (action === "create_cloud_snapshot") {
      const targetWs = String(body.workspaceId || "ALL").trim();
      const fullMigration = targetWs === "ALL";
      const result = await saveCloudBackupSnapshot({
        workspaceId: fullMigration ? "default" : targetWs,
        fullMigration,
        trigger: "MANUAL",
        createdBy: guard.session.email,
        label:
          typeof body.label === "string" && body.label.trim()
            ? body.label.trim()
            : fullMigration
            ? `Respaldo Maestro Nube (${new Date().toISOString().slice(0, 10)})`
            : `Respaldo Nube ${targetWs}`,
      });

      // Optionally also email snapshot if requested
      let emailInfo = "";
      if (body.alsoEmail && typeof body.toEmail === "string" && body.toEmail.trim()) {
        const em = await emailBackupSnapshot({
          workspaceId: fullMigration ? "default" : targetWs,
          fullMigration,
          toEmail: body.toEmail.trim(),
        });
        emailInfo = em.ok ? ` · También enviado a ${body.toEmail.trim()}` : "";
      }

      return NextResponse.json(
        {
          ok: true,
          snapshot: result.snapshot,
          counts: result.counts,
          message: `☁️ Respaldo guardado en la nube (${result.sizeKb} KB · ${result.counts.company} empresas, ${result.counts.clients} contactos, ${result.counts.conversations} chats, ${result.counts.quotes} proformas)${emailInfo}.`,
        },
        { status: 201 }
      );
    }

    if (action === "restore_snapshot") {
      const snapshotId = String(body.snapshotId || "").trim();
      if (!snapshotId) return NextResponse.json({ error: "Falta snapshotId." }, { status: 400 });
      const snap = await prisma.cloudBackupSnapshot.findUnique({ where: { id: snapshotId } });
      if (!snap) return NextResponse.json({ error: "Respaldo no encontrado." }, { status: 404 });

      const parsed = JSON.parse(snap.payloadJson);
      const counts = await restoreBackupPayload(parsed, {
        isSuperAdmin: true,
        activeWorkspaceId: snap.workspaceId === "ALL" ? "default" : snap.workspaceId,
      });
      return NextResponse.json({
        ok: true,
        counts,
        message: `✅ Respaldo "${snap.label}" restaurado en producción correctamente.`,
      });
    }

    return NextResponse.json({ error: "Acción no reconocida." }, { status: 400 });
  } catch (err) {
    console.error("Admin cloud backup error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error gestionando respaldo en la nube." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const guard = await requireSuperAdmin();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const { searchParams } = new URL(req.url);
  const id = (searchParams.get("id") || "").trim();
  if (!id) return NextResponse.json({ error: "Falta id." }, { status: 400 });
  await prisma.cloudBackupSnapshot.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
}
