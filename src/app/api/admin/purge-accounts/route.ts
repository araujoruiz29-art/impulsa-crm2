import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/workspace";

/**
 * POST /api/admin/purge-accounts
 * SuperAdmin-only v2.0 deep cleanup:
 * Deletes all created database User accounts (leaving only the env-based SuperAdmin active)
 * and wipes ALL workspace-scoped tables in proper foreign-key order so zero orphan records,
 * conversations, messages, integrations, or company settings remain.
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

    if (!keepDefault) {
      // Full blank-slate wipe across EVERY operational table (child tables first, then parents)
      await prisma.message.deleteMany({});
      await prisma.quoteItem.deleteMany({});
      await prisma.quotePayment.deleteMany({});
      await prisma.sequenceEnrollment.deleteMany({});
      await prisma.sequenceStep.deleteMany({});
      await prisma.automationLog.deleteMany({});

      await Promise.all([
        prisma.conversation.deleteMany({}),
        prisma.quote.deleteMany({}),
        prisma.activity.deleteMany({}),
        prisma.sellerAlert.deleteMany({}),
        prisma.followUpSequence.deleteMany({}),
        prisma.automationRule.deleteMany({}),
        prisma.campaign.deleteMany({}),
        prisma.emailCampaign.deleteMany({}),
        prisma.emailTemplate.deleteMany({}),
        prisma.emailAccount.deleteMany({}),
        prisma.knowledgeDocument.deleteMany({}),
        prisma.booking.deleteMany({}),
        prisma.auditLog.deleteMany({}),
        prisma.whatsAppCall.deleteMany({}),
        prisma.innovationRadarItem.deleteMany({}),
        prisma.hotelReservation.deleteMany({}),
        prisma.hotelRoomType.deleteMany({}),
        prisma.hotelSeasonalRate.deleteMany({}),
        prisma.hotelProfile.deleteMany({}),
        prisma.fiscalDocument.deleteMany({}),
        prisma.fiscalConfig.deleteMany({}),
        prisma.supportTicket.deleteMany({}),
        prisma.deal.deleteMany({}),
        prisma.pipelineStage.deleteMany({}),
        prisma.customFieldDefinition.deleteMany({}),
        prisma.product.deleteMany({}),
      ]);

      await prisma.client.deleteMany({});
      await prisma.account.deleteMany({});
      await prisma.integrationSettings.deleteMany({});
      await prisma.companySettings.deleteMany({});
    } else if (ids.length > 0) {
      const wsFilter = { workspaceId: { in: ids } };
      const idFilter = { id: { in: ids } };

      const convs = await prisma.conversation.findMany({ where: wsFilter, select: { id: true } });
      const convIds = convs.map((c) => c.id);
      if (convIds.length > 0) {
        await prisma.message.deleteMany({ where: { conversationId: { in: convIds } } });
      }

      const quotes = await prisma.quote.findMany({ where: wsFilter, select: { id: true } });
      const quoteIds = quotes.map((q) => q.id);
      if (quoteIds.length > 0) {
        await prisma.quoteItem.deleteMany({ where: { quoteId: { in: quoteIds } } });
        await prisma.quotePayment.deleteMany({ where: { quoteId: { in: quoteIds } } });
      }

      const seqs = await prisma.followUpSequence.findMany({ where: wsFilter, select: { id: true } });
      const seqIds = seqs.map((s) => s.id);
      if (seqIds.length > 0) {
        await prisma.sequenceEnrollment.deleteMany({ where: { sequenceId: { in: seqIds } } });
        await prisma.sequenceStep.deleteMany({ where: { sequenceId: { in: seqIds } } });
      }

      const rules = await prisma.automationRule.findMany({ where: wsFilter, select: { id: true } });
      const ruleIds = rules.map((r) => r.id);
      if (ruleIds.length > 0) {
        await prisma.automationLog.deleteMany({ where: { ruleId: { in: ruleIds } } });
      }

      await Promise.all([
        prisma.conversation.deleteMany({ where: wsFilter }),
        prisma.quote.deleteMany({ where: wsFilter }),
        prisma.activity.deleteMany({ where: wsFilter }),
        prisma.sellerAlert.deleteMany({ where: wsFilter }),
        prisma.followUpSequence.deleteMany({ where: wsFilter }),
        prisma.automationRule.deleteMany({ where: wsFilter }),
        prisma.campaign.deleteMany({ where: wsFilter }),
        prisma.emailCampaign.deleteMany({ where: wsFilter }),
        prisma.emailTemplate.deleteMany({ where: wsFilter }),
        prisma.emailAccount.deleteMany({ where: wsFilter }),
        prisma.knowledgeDocument.deleteMany({ where: wsFilter }),
        prisma.booking.deleteMany({ where: wsFilter }),
        prisma.auditLog.deleteMany({ where: wsFilter }),
        prisma.whatsAppCall.deleteMany({ where: wsFilter }),
        prisma.innovationRadarItem.deleteMany({ where: wsFilter }),
        prisma.hotelReservation.deleteMany({ where: wsFilter }),
        prisma.hotelRoomType.deleteMany({ where: wsFilter }),
        prisma.hotelSeasonalRate.deleteMany({ where: wsFilter }),
        prisma.hotelProfile.deleteMany({ where: idFilter }),
        prisma.fiscalDocument.deleteMany({ where: wsFilter }),
        prisma.fiscalConfig.deleteMany({ where: idFilter }),
        prisma.supportTicket.deleteMany({ where: wsFilter }),
        prisma.deal.deleteMany({ where: wsFilter }),
        prisma.pipelineStage.deleteMany({ where: wsFilter }),
        prisma.customFieldDefinition.deleteMany({ where: wsFilter }),
        prisma.product.deleteMany({ where: wsFilter }),
      ]);

      await prisma.client.deleteMany({ where: wsFilter });
      await prisma.account.deleteMany({ where: wsFilter });
      await prisma.integrationSettings.deleteMany({ where: idFilter });
      await prisma.companySettings.deleteMany({ where: idFilter });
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
      message: keepDefault
        ? `✅ Limpieza v2.0 completada: ${deletedUsers.count} usuario(s) y ${ids.length} empresa(s) adicionales eliminados. Se conservó "default" bajo SuperAdmin.`
        : `✅ Limpieza total v2.0 completada: ${deletedUsers.count} usuario(s), ${ids.length} empresa(s) y todos los chats, clientes, conexiones y datos fueron borrados. Inicio 100% en blanco solo con SuperAdmin.`,
    });
  } catch (err) {
    console.error("Purge accounts error:", err);
    return NextResponse.json(
      { error: "No se pudo completar la limpieza de cuentas." },
      { status: 500 }
    );
  }
}
