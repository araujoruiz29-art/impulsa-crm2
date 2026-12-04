import { PrismaClient, type CompanySettings } from "@prisma/client";
import { getActiveWorkspaceId } from "./workspace";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function applyServerlessPoolParams(url: string, env: NodeJS.ProcessEnv): string {
  const isServerless =
    env.VERCEL === "1" || env.VERCEL === "true" || env.NODE_ENV === "production";
  if (!isServerless) return url;
  if (!url.startsWith("postgres://") && !url.startsWith("postgresql://")) {
    return url;
  }

  try {
    const parsed = new URL(url);
    if (!parsed.searchParams.has("connection_limit")) {
      parsed.searchParams.set("connection_limit", "3");
      if (!parsed.searchParams.has("pool_timeout")) {
        parsed.searchParams.set("pool_timeout", "20");
      }
    }
    return parsed.toString();
  } catch {
    if (/[?&]connection_limit=/i.test(url)) return url;
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}connection_limit=3&pool_timeout=20`;
  }
}

export function resolveRuntimeDbUrl(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const candidates = [
    env.DATABASE_URL_POOLED,
    env.POSTGRES_PRISMA_URL,
    env.DATABASE_URL,
    env.POSTGRES_URL,
    env.STORAGE_POSTGRES_URL,
    env.STORAGE_DATABASE_URL,
    env.POSTGRES_URL_NON_POOLING,
    env.PRISMA_DATABASE_URL,
  ];
  for (const raw of candidates) {
    const val = raw?.trim();
    if (val && (val.startsWith("postgres://") || val.startsWith("postgresql://"))) {
      return applyServerlessPoolParams(val, env);
    }
  }
  for (const raw of Object.values(env)) {
    const val = raw?.trim();
    if (val && (val.startsWith("postgres://") || val.startsWith("postgresql://"))) {
      return applyServerlessPoolParams(val, env);
    }
  }
  for (const raw of Object.values(env)) {
    const val = raw?.trim();
    if (val && val.startsWith("prisma+postgres://")) {
      return val;
    }
  }
  return env.DATABASE_URL || env.PRISMA_DATABASE_URL;
}

const runtimeDbUrl = resolveRuntimeDbUrl();

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(runtimeDbUrl ? { datasources: { db: { url: runtimeDbUrl } } } : {}),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

globalForPrisma.prisma = prisma;

export interface BankAccount {
  bank: string;
  accountNumber: string;
  iban: string;
}

export async function getCompanySettings(explicitWorkspaceId?: string) {
  const workspaceId = explicitWorkspaceId || (await getActiveWorkspaceId());
  let settings = await prisma.companySettings.findUnique({
    where: { id: workspaceId },
  });
  if (!settings) {
    if (workspaceId === "default") {
      settings = await prisma.companySettings.create({
        data: {
          id: "default",
          ownerUserId: "superadmin",
          bankAccountsJson: "[]",
        },
      });
      await prisma.automationRule
        .findFirst({
          where: { workspaceId: "default", trigger: "NEW_WHATSAPP_MESSAGE", actionType: "AI_REPLY" },
          select: { id: true },
        })
        .then(async (existingRule) => {
          if (!existingRule) {
            await prisma.automationRule.create({
              data: {
                workspaceId: "default",
                name: "Respuesta inteligente de IA en WhatsApp",
                description:
                  "Responde consultas nuevas de WhatsApp automáticamente usando tu catálogo y base de conocimiento, y avisa al vendedor cuando el cliente está listo para comprar.",
                trigger: "NEW_WHATSAPP_MESSAGE",
                channel: "WHATSAPP",
                delayHours: 0,
                actionType: "AI_REPLY",
                active: true,
              },
            });
          }
        })
        .catch(() => {});
    } else {
      const now = new Date();
      const fallback: CompanySettings = {
        id: workspaceId,
        ownerUserId: "",
        active: true,
        plan: "PRO",
        trialEndsAt: null,
        enabledModulesJson: "",
        suspendedReason: "",
        companyName: "Mi Empresa",
        brandName: "Mi Empresa",
        primaryColor: "#22115d",
        accentColor: "#0070C0",
        legalId: "",
        address: "",
        phone: "",
        whatsapp: "",
        sinpePhone: "",
        email: "",
        secondaryEmail: "",
        billingEmail: "",
        defaultSeller: "Administrador",
        defaultCurrency: "CRC",
        defaultTaxRate: 0.13,
        defaultTaxMode: "IVA_INCLUIDO",
        defaultPaymentTerms: "CONTADO",
        defaultValidity: "30 días",
        nextQuoteNumber: 1001,
        footerMotto: "Gracias por su preferencia",
        bankAccountsJson: "[]",
        logoPath: "",
        sinpeLogoPath: "",
        publicStoreEnabled: true,
        publicBookingEnabled: true,
        bookingHoursJson: '{"days":[1,2,3,4,5],"start":"08:00","end":"17:00","slotMinutes":30}',
        roundRobinEnabled: false,
        roundRobinIndex: 0,
        createdAt: now,
        updatedAt: now,
      };
      return fallback;
    }
  }
  return settings;
}

export async function getIntegrationSettings(explicitWorkspaceId?: string) {
  const workspaceId = explicitWorkspaceId || (await getActiveWorkspaceId());
  let settings = await prisma.integrationSettings.findUnique({
    where: { id: workspaceId },
  });
  if (!settings) {
    settings = await prisma.integrationSettings.create({
      data: { id: workspaceId },
    });
  }
  return settings;
}

export function parseBankAccounts(json: string): BankAccount[] {
  try {
    const parsed = JSON.parse(json);
    if (Array.isArray(parsed)) return parsed;
    return [];
  } catch {
    return [];
  }
}
