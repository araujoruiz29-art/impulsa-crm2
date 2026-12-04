import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveWorkspaceId, getCurrentSession, requireOwnerOrAdmin, WORKSPACE_COOKIE } from "@/lib/workspace";
import { normalizePlan, resolveEnabledModules } from "@/lib/plans";
import { ensureDefaultWhatsAppAiRule } from "@/lib/automations";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getCurrentSession();
  if (!session && process.env.CRM_DISABLE_AUTH !== "true") {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }
  const activeId = await getActiveWorkspaceId();

  // Strict multi-tenant isolation: AGENT sees only assigned active company; OWNER sees only owned active companies; SUPERADMIN sees all
  const companies = await prisma.companySettings.findMany({
    where:
      session && session.role === "AGENT"
        ? { id: activeId, active: true }
        : session && session.role !== "SUPERADMIN"
        ? { ownerUserId: session.userId, active: true }
        : undefined,
    orderBy: { createdAt: "asc" },
  });

  const workspaces = await Promise.all(
    companies.map(async (c) => {
      const [clientsCount, quotesCount] = await Promise.all([
        prisma.client.count({ where: { workspaceId: c.id } }),
        prisma.quote.count({ where: { workspaceId: c.id } }),
      ]);
      const trialDaysLeft =
        c.plan === "PRUEBA" && c.trialEndsAt
          ? Math.ceil((c.trialEndsAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000))
          : null;
      return {
        id: c.id,
        brandName: c.brandName,
        companyName: c.companyName,
        primaryColor: c.primaryColor,
        accentColor: c.accentColor,
        logoPath: c.logoPath,
        defaultCurrency: c.defaultCurrency,
        defaultTaxMode: c.defaultTaxMode,
        defaultSeller: c.defaultSeller,
        isClientOwned: c.ownerUserId !== "superadmin",
        plan: normalizePlan(c.plan),
        trialDaysLeft,
        enabledModules: resolveEnabledModules(c.plan, c.enabledModulesJson),
        clientsCount,
        quotesCount,
      };
    })
  );

  const resolvedActive = workspaces.some((w) => w.id === activeId)
    ? activeId
    : workspaces[0]?.id || (session?.role === "SUPERADMIN" ? "default" : "");

  let userName = "";
  if (session?.userId && session.userId !== "superadmin" && session.userId !== "platform_admin") {
    const dbUser = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { name: true },
    });
    userName = dbUser?.name || "";
  } else if (session?.role === "SUPERADMIN") {
    userName = "SuperAdmin";
  }

  return NextResponse.json(
    {
      activeWorkspaceId: resolvedActive,
      role: session?.role || (process.env.CRM_DISABLE_AUTH === "true" ? "SUPERADMIN" : "OWNER"),
      userEmail: session?.email || "",
      userName,
      workspaces,
    },
    {
      headers: {
        "Cache-Control": "no-store, private",
      },
    }
  );
}

// Create a brand new company workspace (SUPERADMIN only)
export async function POST(req: NextRequest) {
  try {
    const guard = await requireOwnerOrAdmin();
    if (!guard.ok) {
      return NextResponse.json({ error: guard.error }, { status: guard.status });
    }
    const session = guard.session;
    if (session.role !== "SUPERADMIN") {
      return NextResponse.json(
        { error: "Solo el administrador de la plataforma puede crear nuevas empresas." },
        { status: 403 }
      );
    }
    const ownerUserId = "superadmin";

    const body = await req.json();
    const brandName = String(body.brandName || "").trim();
    if (!brandName) {
      return NextResponse.json({ error: "El nombre de la empresa es obligatorio." }, { status: 400 });
    }

    const slug =
      "ws_" +
      brandName
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "")
        .slice(0, 24) +
      "_" +
      Date.now().toString().slice(-4);

    const primaryColor = String(body.primaryColor || "#1E1046");
    const accentColor = String(body.accentColor || "#0070C0");
    const defaultCurrency = String(body.defaultCurrency || "CRC");
    const defaultTaxRate = body.defaultTaxRate !== undefined ? Number(body.defaultTaxRate) : 0.13;
    const defaultTaxMode = String(body.defaultTaxMode || "IVA_INCLUIDO");
    const defaultSeller = String(body.defaultSeller || "Administrador");

    const company = await prisma.companySettings.create({
      data: {
        id: slug,
        ownerUserId,
        brandName,
        companyName: String(body.companyName || brandName),
        primaryColor,
        accentColor,
        legalId: String(body.legalId || ""),
        address: String(body.address || ""),
        phone: String(body.phone || ""),
        whatsapp: String(body.whatsapp || ""),
        sinpePhone: String(body.sinpePhone || ""),
        email: String(body.email || session?.email || ""),
        secondaryEmail: String(body.secondaryEmail || ""),
        billingEmail: String(body.billingEmail || ""),
        defaultSeller,
        defaultCurrency,
        defaultTaxRate,
        defaultTaxMode,
        nextQuoteNumber: Number(body.nextQuoteNumber) || 1001,
        footerMotto: String(body.footerMotto || `Gracias por preferir a ${brandName}`),
        logoPath: String(body.logoPath || ""),
        bankAccountsJson: "[]",
      },
    });

    await prisma.integrationSettings.create({
      data: {
        id: slug,
        smtpFromName: brandName,
        smtpFromEmail: String(body.email || session?.email || ""),
        metaVerifyToken: `${slug}_verify`,
        aiSystemPrompt: "",
        aiKnowledgeBase: "",
      },
    });

    await ensureDefaultWhatsAppAiRule(slug);

    const isProd =
      process.env.NODE_ENV === "production" &&
      !req.url.includes("localhost") &&
      !req.url.includes("127.0.0.1");

    const res = NextResponse.json({ workspace: company }, { status: 201 });
    res.cookies.set(WORKSPACE_COOKIE, slug, {
      httpOnly: false,
      sameSite: "lax",
      secure: isProd,
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
    return res;
  } catch (err) {
    console.error("Create workspace error:", err);
    return NextResponse.json({ error: "No se pudo crear la empresa." }, { status: 500 });
  }
}

// Switch active workspace (strictly verified for ownership & active status)
export async function PATCH(req: NextRequest) {
  const session = await getCurrentSession();
  if (!session && process.env.CRM_DISABLE_AUTH !== "true") {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }
  const body = await req.json();
  const workspaceId = String(body.workspaceId || "default");
  const exists = await prisma.companySettings.findUnique({ where: { id: workspaceId } });
  if (!exists) {
    return NextResponse.json({ error: "Empresa no encontrada." }, { status: 404 });
  }
  if (session && session.role === "AGENT") {
    return NextResponse.json({ error: "Los vendedores no pueden cambiar de empresa." }, { status: 403 });
  }
  if (session && session.role !== "SUPERADMIN" && (exists.ownerUserId !== session.userId || !exists.active)) {
    return NextResponse.json({ error: "No tienes acceso a esta empresa." }, { status: 403 });
  }
  const isProd =
    process.env.NODE_ENV === "production" &&
    !req.url.includes("localhost") &&
    !req.url.includes("127.0.0.1");

  const res = NextResponse.json({ ok: true, activeWorkspaceId: workspaceId });
  res.cookies.set(WORKSPACE_COOKIE, workspaceId, {
    httpOnly: false,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}
