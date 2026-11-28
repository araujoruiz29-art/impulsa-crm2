import { cookies } from "next/headers";
import { AuthSession, SESSION_COOKIE, verifySessionToken } from "./auth";
import { prisma } from "./prisma";

export const WORKSPACE_COOKIE = "crm_workspace_id";

export async function getCurrentSession(): Promise<AuthSession | null> {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    return await verifySessionToken(token);
  } catch {
    return null;
  }
}

/**
 * Returns the active workspace ID, strictly enforcing multi-tenant ownership & active company status:
 * - SUPERADMIN can access any existing workspace (defaults to "default").
 * - AGENT (vendedor) is strictly locked to their assigned active user.workspaceId & active company.
 * - OWNER users can ONLY access active workspaces where ownerUserId === session.userId.
 * - Unauthenticated requests fail-closed (never silently fall back to "default").
 */
export async function getActiveWorkspaceId(): Promise<string> {
  try {
    const store = await cookies();
    const requestedId = store.get(WORKSPACE_COOKIE)?.value?.trim() || "";
    const session = await verifySessionToken(store.get(SESSION_COOKIE)?.value);

    if (!session) {
      if (process.env.CRM_DISABLE_AUTH === "true") {
        return requestedId || "default";
      }
      return "__unauthenticated";
    }

    if (session.role === "PLATFORM_ADMIN") {
      // Strict zero-access: Platform Admin manages SaaS subscriptions only and NEVER accesses tenant operational data
      return "__platform_admin";
    }

    if (session.role === "AGENT") {
      const agent = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { workspaceId: true, active: true },
      });
      if (agent?.active && agent.workspaceId) {
        const company = await prisma.companySettings.findUnique({
          where: { id: agent.workspaceId },
          select: { id: true, active: true, plan: true, trialEndsAt: true },
        });
        const trialExpired =
          company?.plan === "PRUEBA" &&
          Boolean(company.trialEndsAt && company.trialEndsAt.getTime() < Date.now());
        if (company?.active && !trialExpired) return company.id;
      }
      return `__disabled_${session.userId}`;
    }

    if (session.role !== "SUPERADMIN") {
      if (requestedId) {
        const owned = await prisma.companySettings.findFirst({
          where: { id: requestedId, ownerUserId: session.userId, active: true },
          select: { id: true, plan: true, trialEndsAt: true },
        });
        const trialExpired =
          owned?.plan === "PRUEBA" &&
          Boolean(owned.trialEndsAt && owned.trialEndsAt.getTime() < Date.now());
        if (owned && !trialExpired) return owned.id;
      }
      const firstOwned = await prisma.companySettings.findFirst({
        where: { ownerUserId: session.userId, active: true },
        orderBy: { createdAt: "asc" },
        select: { id: true, plan: true, trialEndsAt: true },
      });
      const firstExpired =
        firstOwned?.plan === "PRUEBA" &&
        Boolean(firstOwned.trialEndsAt && firstOwned.trialEndsAt.getTime() < Date.now());
      if (firstOwned && !firstExpired) return firstOwned.id;
      return `__unowned_${session.userId}`;
    }

    if (requestedId) return requestedId;
    return "default";
  } catch {
    // Fallback only outside Next.js HTTP request context (CLI scripts)
    return "default";
  }
}

export async function requireOwnerOrAdmin(): Promise<
  { ok: true; session: AuthSession; workspaceId: string } | { ok: false; status: number; error: string }
> {
  const session = await getCurrentSession();
  if (!session) {
    if (process.env.CRM_DISABLE_AUTH === "true") {
      const workspaceId = await getActiveWorkspaceId();
      return {
        ok: true,
        session: { userId: "superadmin", email: "local@dev", role: "SUPERADMIN" },
        workspaceId,
      };
    }
    return { ok: false, status: 401, error: "Sesión requerida. Inicia sesión nuevamente." };
  }
  if (session.role === "PLATFORM_ADMIN") {
    return {
      ok: false,
      status: 403,
      error: "El Administrador SaaS no tiene acceso a los datos privados de las empresas.",
    };
  }
  if (session.role === "AGENT") {
    return {
      ok: false,
      status: 403,
      error: "Solo el dueño de la empresa o el administrador puede realizar esta acción.",
    };
  }
  const workspaceId = await getActiveWorkspaceId();
  if (workspaceId.startsWith("__")) {
    return { ok: false, status: 403, error: "Tu empresa se encuentra suspendida o sin acceso activo." };
  }
  return { ok: true, session, workspaceId };
}

export async function requireSuperAdmin(): Promise<
  { ok: true; session: AuthSession } | { ok: false; status: number; error: string }
> {
  const session = await getCurrentSession();
  if (!session) {
    if (process.env.CRM_DISABLE_AUTH === "true") {
      return { ok: true, session: { userId: "superadmin", email: "local@dev", role: "SUPERADMIN" } };
    }
    return { ok: false, status: 401, error: "No autorizado." };
  }
  if (session.role !== "SUPERADMIN" && session.role !== "PLATFORM_ADMIN") {
    return { ok: false, status: 403, error: "Solo el Administrador SaaS puede gestionar compañías." };
  }
  return { ok: true, session };
}
