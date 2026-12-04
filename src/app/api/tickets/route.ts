import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { computeSlaDueDate } from "@/lib/crm-enterprise";

export async function GET(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    const status = (searchParams.get("status") || "").trim();
    const priority = (searchParams.get("priority") || "").trim();

    const tickets = await prisma.supportTicket.findMany({
      where: {
        workspaceId,
        ...(status && status !== "ALL" ? { status } : {}),
        ...(priority && priority !== "ALL" ? { priority } : {}),
        ...(q
          ? {
              OR: [
                { subject: { contains: q } },
                { description: { contains: q } },
                { category: { contains: q } },
                { assignedTo: { contains: q } },
              ],
            }
          : {}),
      },
      include: {
        account: { select: { id: true, name: true } },
        client: { select: { id: true, company: true, contactName: true, email: true, phone: true } },
      },
      orderBy: [{ escalated: "desc" }, { createdAt: "desc" }],
    });

    return NextResponse.json({ tickets });
  } catch (err) {
    console.error("GET /api/tickets error:", err);
    return NextResponse.json({ error: "Error cargando tickets de soporte." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const body = await req.json();
    const subject = String(body.subject || "").trim();
    if (!subject) {
      return NextResponse.json({ error: "El asunto del ticket es obligatorio." }, { status: 400 });
    }

    const last = await prisma.supportTicket.findFirst({
      where: { workspaceId },
      orderBy: { number: "desc" },
      select: { number: true },
    });
    const nextNumber = (last?.number || 1000) + 1;

    const priority = ["BAJA", "MEDIA", "ALTA", "URGENTE"].includes(String(body.priority).toUpperCase())
      ? String(body.priority).toUpperCase()
      : "MEDIA";
    const { slaHours, slaDueAt } = computeSlaDueDate(priority, Number(body.slaHours) || undefined);

    const ticket = await prisma.supportTicket.create({
      data: {
        workspaceId,
        number: nextNumber,
        subject,
        description: String(body.description || "").trim(),
        status: "ABIERTO",
        priority,
        category: String(body.category || "Soporte General").trim(),
        channel: String(body.channel || "WHATSAPP").trim(),
        assignedTo: String(body.assignedTo || "Asesor").trim(),
        slaHours,
        slaDueAt,
        escalated: priority === "URGENTE",
        accountId: body.accountId ? String(body.accountId) : null,
        clientId: body.clientId ? String(body.clientId) : null,
        customFieldsJson:
          typeof body.customFields === "object" && body.customFields !== null
            ? JSON.stringify(body.customFields)
            : "{}",
      },
      include: {
        account: { select: { id: true, name: true } },
        client: { select: { id: true, company: true, contactName: true } },
      },
    });

    return NextResponse.json({ ticket }, { status: 201 });
  } catch (err) {
    console.error("POST /api/tickets error:", err);
    return NextResponse.json({ error: "No se pudo crear el ticket." }, { status: 500 });
  }
}
