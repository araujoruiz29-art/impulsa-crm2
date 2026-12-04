import { prisma } from "@/lib/prisma";
import { normalizeCRPhone } from "@/lib/format";

export interface ResolveQuoteClientInput {
  workspaceId: string;
  clientId?: string | null;
  clientCode?: string | null;
  clientCompany?: string | null;
  clientContact?: string | null;
  clientAddress?: string | null;
  clientPhone?: string | null;
  clientEmail?: string | null;
  seller?: string | null;
  estimatedValue?: number;
  stage?: string;
  promoteToCotizado?: boolean;
  source?: string;
  quoteNumber?: number;
}

export interface ResolveQuoteClientResult {
  clientId: string | null;
  created: boolean;
}

const GENERIC_COMPANY_NAMES = new Set(["", "cliente general", "sin nombre", "cliente"]);

/**
 * Finds an existing CRM Client matching the quote's contact details or creates
 * a new one automatically so proformas created/sent with manual client details
 * always persist the contact in the CRM.
 */
export async function resolveOrCreateClientForQuote(
  input: ResolveQuoteClientInput,
  db: Pick<typeof prisma, "client"> = prisma
): Promise<ResolveQuoteClientResult> {
  const workspaceId = input.workspaceId;
  const code = String(input.clientCode || "").trim();
  const company = String(input.clientCompany || "").trim();
  const contactName = String(input.clientContact || "").trim();
  const address = String(input.clientAddress || "").trim();
  const rawPhone = String(input.clientPhone || "").trim();
  const normalizedPhone = normalizeCRPhone(rawPhone);
  const email = String(input.clientEmail || "").trim();
  const emailLower = email.toLowerCase();
  const seller = String(input.seller || "").trim();
  const estimatedValue = Number(input.estimatedValue);
  const hasEstimatedValue = Number.isFinite(estimatedValue) && estimatedValue > 0;

  let existing = input.clientId
    ? await db.client.findFirst({
        where: { id: String(input.clientId), workspaceId },
      })
    : null;

  if (!existing) {
    const hasMeaningfulCompany = !GENERIC_COMPANY_NAMES.has(company.toLowerCase());
    const hasAnyContactInfo = Boolean(
      hasMeaningfulCompany || contactName || normalizedPhone || email
    );
    if (!hasAnyContactInfo) {
      return { clientId: null, created: false };
    }

    // 1. Try matching by phone / whatsapp / email first (strongest identifiers)
    const strongMatches: Array<Record<string, string>> = [];
    if (normalizedPhone) {
      strongMatches.push({ whatsapp: normalizedPhone }, { phone: normalizedPhone });
    }
    if (rawPhone && rawPhone !== normalizedPhone) {
      strongMatches.push({ phone: rawPhone }, { whatsapp: rawPhone });
    }
    if (email) {
      strongMatches.push({ email });
      if (emailLower !== email) {
        strongMatches.push({ email: emailLower });
      }
    }

    if (strongMatches.length > 0) {
      existing = await db.client.findFirst({
        where: { workspaceId, OR: strongMatches },
      });
    }

    // 2. Fallback: match by exact company name if no conflicting phone/email
    if (!existing && hasMeaningfulCompany) {
      const companyMatch = await db.client.findFirst({
        where: { workspaceId, company },
      });
      if (companyMatch) {
        const existingNormPhone = normalizeCRPhone(companyMatch.whatsapp || companyMatch.phone);
        const existingEmailLower = (companyMatch.email || "").trim().toLowerCase();
        const phoneConflicts =
          Boolean(normalizedPhone && existingNormPhone && normalizedPhone !== existingNormPhone);
        const emailConflicts =
          Boolean(emailLower && existingEmailLower && emailLower !== existingEmailLower);
        if (!phoneConflicts && !emailConflicts) {
          existing = companyMatch;
        }
      }
    }
  }

  if (existing) {
    const patch: Record<string, unknown> = {};
    if (!existing.code && code) patch.code = code;
    if (!existing.contactName && contactName) patch.contactName = contactName;
    if (!existing.phone && (rawPhone || normalizedPhone)) patch.phone = rawPhone || normalizedPhone;
    if (!existing.whatsapp && normalizedPhone) patch.whatsapp = normalizedPhone;
    if (!existing.email && email) patch.email = email;
    if (!existing.address && address) patch.address = address;
    if (hasEstimatedValue) patch.estimatedValue = estimatedValue;
    if (
      input.promoteToCotizado &&
      (existing.stage === "NUEVO" || existing.stage === "CONTACTADO")
    ) {
      patch.stage = "COTIZADO";
    }

    if (Object.keys(patch).length > 0) {
      await db.client.update({
        where: { id: existing.id },
        data: patch,
      });
    }

    return { clientId: existing.id, created: false };
  }

  const finalCompany =
    !GENERIC_COMPANY_NAMES.has(company.toLowerCase())
      ? company
      : contactName || rawPhone || email || "Cliente";

  const defaultSource =
    input.source || (normalizedPhone ? "WHATSAPP" : email ? "CORREO" : "MANUAL");
  const defaultStage =
    input.stage || (input.promoteToCotizado ? "COTIZADO" : "NUEVO");

  const created = await db.client.create({
    data: {
      workspaceId,
      code,
      company: finalCompany,
      contactName,
      phone: rawPhone || normalizedPhone,
      whatsapp: normalizedPhone,
      email,
      address,
      stage: defaultStage,
      contactType: "CLIENTE",
      source: defaultSource,
      estimatedValue: hasEstimatedValue ? estimatedValue : 0,
      assignedTo: seller || "Asesor",
      notes: input.quoteNumber
        ? `Creado automáticamente desde Factura Proforma #${input.quoteNumber}.`
        : "Creado automáticamente desde Factura Proforma.",
    },
  });

  return { clientId: created.id, created: true };
}
