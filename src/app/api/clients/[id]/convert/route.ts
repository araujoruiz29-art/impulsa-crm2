import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveWorkspaceId } from "@/lib/workspace";

/**
 * Zoho-style 1-click Lead Conversion:
 * Converts a Lead (Client with recordType="LEAD") into:
 * 1) Account (reusing existing Account by name or creating a new one)
 * 2) Contact (updates Client recordType -> "CONTACTO" and links accountId)
 * 3) Optional Deal (creates Deal linked to Account & Contact)
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));

    const lead = await prisma.client.findFirst({
      where: { id, workspaceId },
    });

    if (!lead) {
      return NextResponse.json({ error: "Lead/cliente no encontrado." }, { status: 404 });
    }

    const accountName = String(body.accountName || lead.company || lead.contactName || "Cuenta sin nombre").trim();

    let account = await prisma.account.findFirst({
      where: { workspaceId, name: accountName },
    });

    if (!account) {
      account = await prisma.account.create({
        data: {
          workspaceId,
          name: accountName,
          industry: String(body.industry || "").trim(),
          segment: String(body.segment || "B2B").trim(),
          accountType: "CLIENTE",
          phone: lead.phone || lead.whatsapp || "",
          email: lead.email || "",
          owner: lead.assignedTo || "Asesor",
          notes: `Convertida desde Lead ${lead.contactName || lead.company}.`,
        },
      });
    }

    const updatedContact = await prisma.client.update({
      where: { id: lead.id },
      data: {
        recordType: "CONTACTO",
        accountId: account.id,
        stage: lead.stage === "NUEVO" ? "CONTACTADO" : lead.stage,
        ...(body.jobTitle ? { jobTitle: String(body.jobTitle).trim() } : {}),
      },
    });

    let deal = null;
    const shouldCreateDeal = body.createDeal !== false;
    if (shouldCreateDeal) {
      const dealTitle = String(body.dealTitle || `Oportunidad — ${account.name}`).trim();
      const dealAmount = Number(body.dealAmount ?? lead.estimatedValue) || 0;
      deal = await prisma.deal.create({
        data: {
          workspaceId,
          title: dealTitle,
          amount: dealAmount,
          currency: String(body.currency || "CRC"),
          stage: String(body.dealStage || "CONTACTADO"),
          probability: 30,
          owner: lead.assignedTo || "Asesor",
          source: lead.source || "WHATSAPP",
          accountId: account.id,
          clientId: updatedContact.id,
          notes: `Oportunidad creada al convertir el Lead ${lead.contactName || lead.company}.`,
        },
      });
    }

    await prisma.activity.create({
      data: {
        workspaceId,
        clientId: updatedContact.id,
        type: "NOTA",
        title: "Lead convertido a Cuenta + Contacto" + (deal ? " + Acuerdo" : ""),
        description: `Cuenta: ${account.name}${deal ? ` · Acuerdo: ${deal.title}` : ""}`,
        completed: true,
      },
    });

    return NextResponse.json({
      ok: true,
      account,
      contact: updatedContact,
      deal,
    });
  } catch (err) {
    console.error("POST /api/clients/[id]/convert error:", err);
    return NextResponse.json({ error: "No se pudo convertir el lead." }, { status: 500 });
  }
}
