import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/workspace";
import { hashPassword } from "@/lib/password";
import { ALL_MODULE_KEYS, PLAN_PRESETS, normalizePlan, resolveEnabledModules } from "@/lib/plans";
import { ensureDefaultWhatsAppAiRule } from "@/lib/automations";

// SuperAdmin-only SaaS companies control panel API (fail-closed)
export async function GET() {
  const guard = await requireSuperAdmin();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const companies = await prisma.companySettings.findMany({
    orderBy: { createdAt: "asc" },
  });

  const [integrationsList, usersList] = await Promise.all([
    prisma.integrationSettings.findMany(),
    prisma.user.findMany({
      select: { id: true, email: true, name: true, role: true, workspaceId: true, active: true },
    }),
  ]);

  const intById = new Map(integrationsList.map((i) => [i.id, i]));
  const userById = new Map(usersList.map((u) => [u.id, u]));

  const rows = await Promise.all(
    companies.map(async (c) => {
      const [clientsCount, conversationsCount, quotesCount, emailAccountsCount] = await Promise.all([
        prisma.client.count({ where: { workspaceId: c.id, contactType: "CLIENTE" } }),
        prisma.conversation.count({ where: { workspaceId: c.id } }),
        prisma.quote.count({ where: { workspaceId: c.id } }),
        prisma.emailAccount.count({ where: { workspaceId: c.id, active: true } }),
      ]);

      const integ = intById.get(c.id);
      const owner = c.ownerUserId !== "superadmin" ? userById.get(c.ownerUserId) : null;
      const agentsCount = usersList.filter((u) => u.workspaceId === c.id && u.role === "AGENT").length;

      const trialDaysLeft =
        c.plan === "PRUEBA" && c.trialEndsAt
          ? Math.ceil((c.trialEndsAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000))
          : null;

      return {
        id: c.id,
        brandName: c.brandName,
        companyName: c.companyName,
        email: c.email,
        phone: c.phone || c.whatsapp,
        active: c.active,
        plan: normalizePlan(c.plan),
        trialEndsAt: c.trialEndsAt,
        trialDaysLeft,
        enabledModules: resolveEnabledModules(c.plan, c.enabledModulesJson),
        hasCustomModules: Boolean((c.enabledModulesJson || "").trim()),
        suspendedReason: c.suspendedReason || "",
        createdAt: c.createdAt,
        ownerEmail: owner?.email || (c.ownerUserId === "superadmin" ? "SuperAdmin" : ""),
        ownerName: owner?.name || c.defaultSeller,
        ownerUserId: c.ownerUserId,
        stats: {
          clientsCount,
          conversationsCount,
          quotesCount,
          agentsCount,
        },
        connections: {
          whatsapp: Boolean(integ?.metaAccessToken && integ?.metaPhoneNumberId),
          social: Boolean(
            (integ?.metaPageAccessToken || integ?.metaAccessToken) &&
              (integ?.metaPageId || integ?.metaIgAccountId)
          ),
          email: emailAccountsCount > 0 || Boolean(integ?.smtpHost && integ?.smtpUser && integ?.smtpPass),
          ai: Boolean(integ?.aiApiKey),
        },
      };
    })
  );

  return NextResponse.json({ companies: rows });
}

export async function PATCH(req: NextRequest) {
  try {
    const guard = await requireSuperAdmin();
    if (!guard.ok) {
      return NextResponse.json({ error: guard.error }, { status: guard.status });
    }

    const body = await req.json();
    const id = String(body.id || "");
    if (!id) {
      return NextResponse.json({ error: "ID de empresa requerido." }, { status: 400 });
    }

    if (id === "default" && body.active === false) {
      const current = await prisma.companySettings.findUnique({
        where: { id: "default" },
        select: { ownerUserId: true },
      });
      if (!current || current.ownerUserId === "superadmin") {
        return NextResponse.json(
          { error: "Asigna primero un dueño propio a esta empresa antes de suspenderla." },
          { status: 400 }
        );
      }
    }

    // Assign or create a dedicated OWNER user for an existing workspace (e.g. separate workspace from SuperAdmin)
    if (body.assignOwner && typeof body.assignOwner === "object") {
      const ownerEmail = String(body.assignOwner.email || "").trim().toLowerCase();
      const ownerName = String(body.assignOwner.name || "").trim();
      const ownerPassword = String(body.assignOwner.password || "");
      if (!ownerEmail || !ownerEmail.includes("@") || ownerPassword.length < 8) {
        return NextResponse.json(
          { error: "Correo válido y contraseña de mínimo 8 caracteres son obligatorios para el dueño." },
          { status: 400 }
        );
      }
      const existingOwner = await prisma.user.findUnique({ where: { email: ownerEmail } });
      let ownerId = existingOwner?.id;
      if (!existingOwner) {
        const createdOwner = await prisma.user.create({
          data: {
            email: ownerEmail,
            name: ownerName || ownerEmail.split("@")[0],
            passwordHash: hashPassword(ownerPassword),
            role: "OWNER",
            workspaceId: id,
            active: true,
          },
        });
        ownerId = createdOwner.id;
      } else {
        if (existingOwner.role === "PLATFORM_ADMIN") {
          return NextResponse.json(
            { error: "Ese correo pertenece a un Administrador SaaS. Usa un correo distinto para el cliente." },
            { status: 400 }
          );
        }
        await prisma.user.update({
          where: { id: existingOwner.id },
          data: {
            name: ownerName || existingOwner.name,
            passwordHash: hashPassword(ownerPassword),
            role: "OWNER",
            active: true,
          },
        });
      }

      const reassigned = await prisma.companySettings.update({
        where: { id },
        data: {
          ownerUserId: ownerId!,
          ...(ownerName ? { defaultSeller: ownerName } : {}),
        },
      });
      return NextResponse.json({
        ok: true,
        company: reassigned,
        message: `✅ Dueño propio (${ownerEmail}) asignado correctamente a "${reassigned.brandName}".`,
      });
    }

    const updateData: {
      active?: boolean;
      plan?: string;
      trialEndsAt?: Date | null;
      enabledModulesJson?: string;
      suspendedReason?: string;
    } = {};
    if (body.active !== undefined) updateData.active = Boolean(body.active);
    if (typeof body.plan === "string" && body.plan.trim()) {
      const nextPlan = normalizePlan(body.plan);
      updateData.plan = nextPlan;
      // Preserve active vertical modules (hotel_mode, fe_cr_44) when changing plan
      const curComp = await prisma.companySettings.findUnique({
        where: { id },
        select: { plan: true, enabledModulesJson: true },
      });
      const currentMods = resolveEnabledModules(curComp?.plan, curComp?.enabledModulesJson);
      const activeVerticals = currentMods.filter((m) => m === "hotel_mode" || m === "fe_cr_44");
      updateData.enabledModulesJson =
        activeVerticals.length > 0
          ? JSON.stringify([...PLAN_PRESETS[nextPlan].modules, ...activeVerticals])
          : "";
      if (nextPlan === "PRUEBA") {
        const days = Math.max(1, Math.min(90, Number(body.trialDays) || 14));
        updateData.trialEndsAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
      } else {
        updateData.trialEndsAt = null;
      }
    }
    if (Array.isArray(body.enabledModules)) {
      const validSet = new Set<string>(ALL_MODULE_KEYS);
      const clean = body.enabledModules.filter((k: unknown): k is string => typeof k === "string" && validSet.has(k));
      updateData.enabledModulesJson = JSON.stringify(clean);
    }
    if (body.resetModulesToPlan === true) {
      updateData.enabledModulesJson = "";
    }
    if (body.extendTrialDays !== undefined) {
      const addDays = Math.max(1, Math.min(90, Number(body.extendTrialDays) || 7));
      const existing = await prisma.companySettings.findUnique({
        where: { id },
        select: { trialEndsAt: true },
      });
      const baseMs =
        existing?.trialEndsAt && existing.trialEndsAt.getTime() > Date.now()
          ? existing.trialEndsAt.getTime()
          : Date.now();
      updateData.plan = "PRUEBA";
      updateData.trialEndsAt = new Date(baseMs + addDays * 24 * 60 * 60 * 1000);
    }
    if (body.suspendedReason !== undefined) updateData.suspendedReason = String(body.suspendedReason);

    const updated = await prisma.companySettings.update({
      where: { id },
      data: updateData,
    });

    // Optional: SuperAdmin password reset for the company owner
    if (
      typeof body.resetOwnerPassword === "string" &&
      body.resetOwnerPassword.length >= 6 &&
      updated.ownerUserId &&
      updated.ownerUserId !== "superadmin"
    ) {
      await prisma.user.update({
        where: { id: updated.ownerUserId },
        data: { passwordHash: hashPassword(body.resetOwnerPassword) },
      });
    }

  return NextResponse.json({ ok: true, company: updated });
  } catch (err) {
    console.error("Admin patch company error:", err);
    return NextResponse.json({ error: "No se pudo actualizar la compañía." }, { status: 500 });
  }
}

// POST: Create a new client company + its isolated OWNER user directly from /admin SaaS console
export async function POST(req: NextRequest) {
  try {
    const guard = await requireSuperAdmin();
    if (!guard.ok) {
      return NextResponse.json({ error: guard.error }, { status: guard.status });
    }
    const body = await req.json();
    const brandName = String(body.brandName || "").trim();
    const ownerName = String(body.ownerName || "").trim();
    const ownerEmail = String(body.ownerEmail || "").trim().toLowerCase();
    const ownerPassword = String(body.ownerPassword || "");
    const plan = ["PRUEBA", "BASICO", "PRO", "ENTERPRISE"].includes(String(body.plan || "").toUpperCase())
      ? String(body.plan).toUpperCase()
      : "PRUEBA";
    const hotelMode = Boolean(body.hotelMode);
    const enableAllModules = Boolean(body.enableAllModules);
    const trialDays = Math.max(1, Math.min(90, Number(body.trialDays) || 14));
    const trialEndsAt = plan === "PRUEBA" ? new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000) : null;
    const defaultCurrency =
      body.defaultCurrency === "USD" || body.defaultCurrency === "CRC"
        ? body.defaultCurrency
        : hotelMode
        ? "USD"
        : "CRC";
    const normalizedPlan = normalizePlan(plan);
    const initialModulesJson = enableAllModules
      ? JSON.stringify(ALL_MODULE_KEYS.filter((k) => k !== "hotel_mode" || hotelMode))
      : hotelMode
      ? JSON.stringify([...PLAN_PRESETS[normalizedPlan].modules, "hotel_mode"])
      : "";

    if (!brandName || !ownerEmail || !ownerEmail.includes("@") || ownerPassword.length < 8) {
      return NextResponse.json(
        { error: "Completa nombre de empresa, correo del dueño y contraseña de al menos 8 caracteres." },
        { status: 400 }
      );
    }

    const dup = await prisma.user.findUnique({ where: { email: ownerEmail } });
    if (dup) {
      return NextResponse.json({ error: "Ya existe un usuario registrado con ese correo." }, { status: 409 });
    }

    const slug =
      "ws_" +
      brandName
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "")
        .slice(0, 22) +
      "_" +
      Date.now().toString().slice(-4);

    const user = await prisma.user.create({
      data: {
        email: ownerEmail,
        name: ownerName || brandName,
        passwordHash: hashPassword(ownerPassword),
        role: "OWNER",
        workspaceId: slug,
        active: true,
      },
    });

    const company = await prisma.companySettings.create({
      data: {
        id: slug,
        ownerUserId: user.id,
        brandName,
        companyName: brandName,
        legalId: "",
        address: "",
        phone: "",
        whatsapp: "",
        sinpePhone: "",
        secondaryEmail: "",
        billingEmail: "",
        sinpeLogoPath: "",
        plan,
        trialEndsAt,
        enabledModulesJson: initialModulesJson,
        active: true,
        email: ownerEmail,
        defaultSeller: ownerName || "Asesor",
        defaultCurrency,
        defaultTaxMode: "IVA_INCLUIDO",
        nextQuoteNumber: 1001,
        footerMotto: `Gracias por preferir a ${brandName}`,
        logoPath: "",
        bankAccountsJson: "[]",
      },
    });

    await prisma.integrationSettings.create({
      data: {
        id: slug,
        smtpFromName: brandName,
        smtpFromEmail: ownerEmail,
        metaVerifyToken: `${slug}_verify_${Date.now().toString().slice(-4)}`,
        aiSystemPrompt: "",
        aiKnowledgeBase: "",
      },
    });

    await ensureDefaultWhatsAppAiRule(slug);

    return NextResponse.json(
      { ok: true, company, ownerEmail: user.email, message: `✅ Empresa "${brandName}" creada y aislada para ${user.email}.` },
      { status: 201 }
    );
  } catch (err) {
    console.error("Admin create company error:", err);
    return NextResponse.json({ error: "No se pudo crear la empresa." }, { status: 500 });
  }
}

// DELETE: Permanently delete a test/client company and its workspace-scoped data (except "default")
export async function DELETE(req: NextRequest) {
  try {
    const guard = await requireSuperAdmin();
    if (!guard.ok) {
      return NextResponse.json({ error: guard.error }, { status: guard.status });
    }
    const id = String(req.nextUrl.searchParams.get("id") || "").trim();
    if (!id) {
      return NextResponse.json({ error: "ID de empresa requerido." }, { status: 400 });
    }

    const existing = await prisma.companySettings.findUnique({ where: { id }, select: { id: true, brandName: true } });
    if (!existing) {
      return NextResponse.json({ error: "Empresa no encontrada." }, { status: 404 });
    }

    const convIds = (
      await prisma.conversation.findMany({ where: { workspaceId: id }, select: { id: true } })
    ).map((c) => c.id);
    if (convIds.length > 0) {
      await prisma.message.deleteMany({ where: { conversationId: { in: convIds } } });
    }
    const quoteIds = (
      await prisma.quote.findMany({ where: { workspaceId: id }, select: { id: true } })
    ).map((q) => q.id);
    if (quoteIds.length > 0) {
      await prisma.quoteItem.deleteMany({ where: { quoteId: { in: quoteIds } } });
      await prisma.quotePayment.deleteMany({ where: { quoteId: { in: quoteIds } } });
    }
    const seqIds = (
      await prisma.followUpSequence.findMany({ where: { workspaceId: id }, select: { id: true } })
    ).map((s) => s.id);
    if (seqIds.length > 0) {
      await prisma.sequenceEnrollment.deleteMany({ where: { sequenceId: { in: seqIds } } });
      await prisma.sequenceStep.deleteMany({ where: { sequenceId: { in: seqIds } } });
    }
    const ruleIds = (
      await prisma.automationRule.findMany({ where: { workspaceId: id }, select: { id: true } })
    ).map((r) => r.id);
    if (ruleIds.length > 0) {
      await prisma.automationLog.deleteMany({ where: { ruleId: { in: ruleIds } } });
    }

    await Promise.allSettled([
      prisma.quote.deleteMany({ where: { workspaceId: id } }),
      prisma.conversation.deleteMany({ where: { workspaceId: id } }),
      prisma.activity.deleteMany({ where: { workspaceId: id } }),
      prisma.sellerAlert.deleteMany({ where: { workspaceId: id } }),
      prisma.followUpSequence.deleteMany({ where: { workspaceId: id } }),
      prisma.automationRule.deleteMany({ where: { workspaceId: id } }),
      prisma.campaign.deleteMany({ where: { workspaceId: id } }),
      prisma.emailCampaign.deleteMany({ where: { workspaceId: id } }),
      prisma.emailTemplate.deleteMany({ where: { workspaceId: id } }),
      prisma.emailAccount.deleteMany({ where: { workspaceId: id } }),
      prisma.knowledgeDocument.deleteMany({ where: { workspaceId: id } }),
      prisma.booking.deleteMany({ where: { workspaceId: id } }),
      prisma.auditLog.deleteMany({ where: { workspaceId: id } }),
      prisma.whatsAppCall.deleteMany({ where: { workspaceId: id } }),
      prisma.innovationRadarItem.deleteMany({ where: { workspaceId: id } }),
      prisma.hotelReservation.deleteMany({ where: { workspaceId: id } }),
      prisma.hotelRoomType.deleteMany({ where: { workspaceId: id } }),
      prisma.hotelSeasonalRate.deleteMany({ where: { workspaceId: id } }),
      prisma.hotelProfile.deleteMany({ where: { id } }),
      prisma.fiscalDocument.deleteMany({ where: { workspaceId: id } }),
      prisma.fiscalConfig.deleteMany({ where: { id } }),
      prisma.supportTicket.deleteMany({ where: { workspaceId: id } }),
      prisma.deal.deleteMany({ where: { workspaceId: id } }),
      prisma.pipelineStage.deleteMany({ where: { workspaceId: id } }),
      prisma.customFieldDefinition.deleteMany({ where: { workspaceId: id } }),
      prisma.product.deleteMany({ where: { workspaceId: id } }),
      prisma.integrationSettings.deleteMany({ where: { id } }),
      prisma.user.deleteMany({
        where: { workspaceId: id, role: { notIn: ["SUPERADMIN", "PLATFORM_ADMIN"] } },
      }),
    ]);

    await prisma.client.deleteMany({ where: { workspaceId: id } });
    await prisma.account.deleteMany({ where: { workspaceId: id } });
    await prisma.companySettings.delete({ where: { id } });

    return NextResponse.json({
      ok: true,
      message: `🗑️ Empresa "${existing.brandName}" eliminada permanentemente.`,
    });
  } catch (err) {
    console.error("Admin delete company error:", err);
    return NextResponse.json({ error: "No se pudo eliminar la empresa." }, { status: 500 });
  }
}
