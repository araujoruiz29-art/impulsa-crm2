import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/workspace";

/**
 * POST /api/admin/purge-accounts
 * SuperAdmin-only v2.0 cleanup:
 * Deletes all created database User accounts (leaving only the env-based SuperAdmin active)
 * and deletes created CompanySettings workspaces + their scoped data.
 *
 * Body: { confirm: "REINICIAR-V2", keepDefault?: boolean }
 */
export async function POST(req: NextRequest) {
  try {
    const guard = await requireSuperAdmin();
    if (!guard.ok) {
      return NextResponse.json({ error: guard.error }, { status: guard.status });
    }

    const body = await req.json().catch(() => ({}));
    if (String(body.confirm || "").trim() !== "REINICIAR-V2") {
      return NextResponse.json(
        { error: 'Confirmación inválida. Envía confirm: "REINICIAR-V2".' },
        { status: 400 }
      );
    }

    const keepDefault = body.keepDefault !== false;

    const companiesToDelete = await prisma.companySettings.findMany({
      where: keepDefault ? { id: { not: "default" } } : undefined,
      select: { id: true },
    });
    const ids = companiesToDelete.map((c) => c.id);

    if (ids.length > 0) {
      await Promise.allSettled([
        prisma.quote.deleteMany({ where: { workspaceId: { in: ids } } }),
        prisma.conversation.deleteMany({ where: { workspaceId: { in: ids } } }),
        prisma.client.deleteMany({ where: { workspaceId: { in: ids } } }),
        prisma.product.deleteMany({ where: { workspaceId: { in: ids } } }),
        prisma.emailAccount.deleteMany({ where: { workspaceId: { in: ids } } }),
        prisma.automationRule.deleteMany({ where: { workspaceId: { in: ids } } }),
        prisma.hotelReservation.deleteMany({ where: { workspaceId: { in: ids } } }),
        prisma.hotelRoomType.deleteMany({ where: { workspaceId: { in: ids } } }),
        prisma.hotelSeasonalRate.deleteMany({ where: { workspaceId: { in: ids } } }),
        prisma.hotelProfile.deleteMany({ where: { id: { in: ids } } }),
        prisma.fiscalDocument.deleteMany({ where: { workspaceId: { in: ids } } }),
        prisma.fiscalConfig.deleteMany({ where: { id: { in: ids } } }),
        prisma.integrationSettings.deleteMany({ where: { id: { in: ids } } }),
        prisma.companySettings.deleteMany({ where: { id: { in: ids } } }),
      ]);
    }

    // Remove all database User accounts so only env-based SuperAdmin remains active
    const deletedUsers = await prisma.user.deleteMany({});

    // If keeping "default", ensure it belongs exclusively to superadmin and is active
    if (keepDefault) {
      await prisma.companySettings.updateMany({
        where: { id: "default" },
        data: { ownerUserId: "superadmin", active: true, suspendedReason: "" },
      });
    }

    return NextResponse.json({
      ok: true,
      deletedUsers: deletedUsers.count,
      deletedCompanies: ids.length,
      keepDefault,
      message: `✅ Limpieza v2.0 completada: ${deletedUsers.count} usuario(s) y ${ids.length} empresa(s) eliminados. Solo queda activa la cuenta de SuperAdmin.`,
    });
  } catch (err) {
    console.error("Purge accounts error:", err);
    return NextResponse.json(
      { error: "No se pudo completar la limpieza de cuentas." },
      { status: 500 }
    );
  }
}
