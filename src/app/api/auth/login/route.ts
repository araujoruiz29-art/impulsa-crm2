import { NextRequest, NextResponse } from "next/server";
import { createSessionToken, getAuthConfig, SESSION_COOKIE, SessionRole } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { WORKSPACE_COOKIE } from "@/lib/workspace";
import { checkSharedRateLimit, getClientIp, timingSafeEqualStr } from "@/lib/security";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const ip = getClientIp(req);

    // Rate-limit brute force attempts: max 10 login attempts per 15 min per IP + email
    const rl = await checkSharedRateLimit(`login:${ip}:${email}`, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Demasiados intentos de inicio de sesión. Intenta nuevamente en ${Math.ceil(
            rl.retryAfterSec / 60
          )} minutos.`,
        },
        { status: 429 }
      );
    }

    const cfg = getAuthConfig();

    const isProd =
      process.env.NODE_ENV === "production" &&
      !req.url.includes("localhost") &&
      !req.url.includes("127.0.0.1");

    // 0. Check dedicated env-based Platform Admin credentials (zero access to tenant data)
    if (
      cfg.platformAdminEmail &&
      cfg.platformAdminPassword &&
      timingSafeEqualStr(email, cfg.platformAdminEmail) &&
      timingSafeEqualStr(password, cfg.platformAdminPassword)
    ) {
      const token = await createSessionToken(email, "platform_admin", "PLATFORM_ADMIN");
      const res = NextResponse.json({ ok: true, email, role: "PLATFORM_ADMIN" });
      res.cookies.set(SESSION_COOKIE, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: isProd,
        path: "/",
        maxAge: 60 * 60 * 24 * 14,
      });
      res.cookies.delete(WORKSPACE_COOKIE);
      return res;
    }

    // 1. Check registered database users FIRST (OWNER, AGENT, PLATFORM_ADMIN)
    // This guarantees that once a company email (e.g. ventas@...) is assigned as OWNER in DB,
    // it NEVER falls back to the legacy env-based SUPERADMIN role.
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      // Only allow legacy env-based SUPERADMIN if this email is NOT a DB user AND
      // either no PLATFORM_ADMIN exists yet OR the default company has not been decoupled yet.
      const [activePlatformAdmins, defaultCompany] = await Promise.all([
        prisma.user.count({ where: { role: "PLATFORM_ADMIN", active: true } }),
        prisma.companySettings.findUnique({
          where: { id: "default" },
          select: { ownerUserId: true },
        }),
      ]);
      const legacySuperAdminAllowed =
        activePlatformAdmins === 0 || !defaultCompany || defaultCompany.ownerUserId === "superadmin";

      if (
        legacySuperAdminAllowed &&
        cfg.adminPassword &&
        timingSafeEqualStr(email, cfg.adminEmail) &&
        timingSafeEqualStr(password, cfg.adminPassword)
      ) {
        const token = await createSessionToken(email, "superadmin", "SUPERADMIN");
        const res = NextResponse.json({ ok: true, email, role: "SUPERADMIN" });
        res.cookies.set(SESSION_COOKIE, token, {
          httpOnly: true,
          sameSite: "lax",
          secure: isProd,
          path: "/",
          maxAge: 60 * 60 * 24 * 14,
        });
        res.cookies.set(WORKSPACE_COOKIE, "default", {
          httpOnly: false,
          sameSite: "lax",
          secure: isProd,
          path: "/",
          maxAge: 60 * 60 * 24 * 365,
        });
        return res;
      }

      return NextResponse.json(
        { error: "Correo o contraseña incorrectos." },
        { status: 401 }
      );
    }

    if (!verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Correo o contraseña incorrectos." },
        { status: 401 }
      );
    }

    if (!user.active) {
      return NextResponse.json(
        { error: "Tu usuario de vendedor está pausado. Contacta al administrador de tu empresa." },
        { status: 403 }
      );
    }

    const role: SessionRole =
      user.role === "SUPERADMIN"
        ? "SUPERADMIN"
        : user.role === "PLATFORM_ADMIN"
        ? "PLATFORM_ADMIN"
        : user.role === "AGENT"
        ? "AGENT"
        : "OWNER";

    if (role === "PLATFORM_ADMIN") {
      const token = await createSessionToken(user.email, user.id, "PLATFORM_ADMIN");
      const res = NextResponse.json({
        ok: true,
        email: user.email,
        name: user.name,
        role: "PLATFORM_ADMIN",
      });
      res.cookies.set(SESSION_COOKIE, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: isProd,
        path: "/",
        maxAge: 60 * 60 * 24 * 14,
      });
      res.cookies.delete(WORKSPACE_COOKIE);
      return res;
    }

    let targetWorkspace = null;
    if (role === "AGENT") {
      if (user.workspaceId) {
        targetWorkspace = await prisma.companySettings.findUnique({
          where: { id: user.workspaceId },
          select: { id: true, active: true, brandName: true, suspendedReason: true, plan: true, trialEndsAt: true },
        });
      }
    } else if (role === "OWNER") {
      targetWorkspace = await prisma.companySettings.findFirst({
        where: { ownerUserId: user.id },
        orderBy: { createdAt: "asc" },
        select: { id: true, active: true, brandName: true, suspendedReason: true, plan: true, trialEndsAt: true },
      });
    } else {
      targetWorkspace = await prisma.companySettings.findFirst({
        orderBy: { createdAt: "asc" },
        select: { id: true, active: true, brandName: true, suspendedReason: true, plan: true, trialEndsAt: true },
      });
    }

    if (role !== "SUPERADMIN" && targetWorkspace && !targetWorkspace.active) {
      return NextResponse.json(
        {
          error: `La cuenta de ${targetWorkspace.brandName} se encuentra temporalmente suspendida.${
            targetWorkspace.suspendedReason ? ` Motivo: ${targetWorkspace.suspendedReason}` : " Contacta a soporte de impulsa CRM."
          }`,
        },
        { status: 403 }
      );
    }

    if (
      role !== "SUPERADMIN" &&
      targetWorkspace &&
      targetWorkspace.plan === "PRUEBA" &&
      targetWorkspace.trialEndsAt &&
      targetWorkspace.trialEndsAt.getTime() < Date.now()
    ) {
      return NextResponse.json(
        {
          error: `Tu período de prueba gratuita de ${targetWorkspace.brandName} finalizó. Contacta a soporte de impulsa CRM para activar tu plan.`,
        },
        { status: 403 }
      );
    }

    const token = await createSessionToken(user.email, user.id, role);
    const res = NextResponse.json({
      ok: true,
      email: user.email,
      name: user.name,
      role,
    });
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });
    if (targetWorkspace) {
      res.cookies.set(WORKSPACE_COOKIE, targetWorkspace.id, {
        httpOnly: false,
        sameSite: "lax",
        secure: isProd,
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    } else {
      res.cookies.set(WORKSPACE_COOKIE, "", {
        httpOnly: false,
        sameSite: "lax",
        secure: isProd,
        path: "/",
        maxAge: 0,
      });
    }
    return res;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Error iniciando sesión." }, { status: 500 });
  }
}
