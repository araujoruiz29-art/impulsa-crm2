import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveWorkspaceId } from "@/lib/workspace";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const { id } = await context.params;

    const account = await prisma.account.findFirst({
      where: { id, workspaceId },
      include: {
        contacts: {
          orderBy: { updatedAt: "desc" },
          select: {
            id: true,
            contactName: true,
            company: true,
            email: true,
            phone: true,
            whatsapp: true,
            jobTitle: true,
            recordType: true,
            preferredChannel: true,
            stage: true,
          },
        },
        deals: {
          orderBy: { updatedAt: "desc" },
          include: {
            client: { select: { id: true, contactName: true, company: true } },
          },
        },
        tickets: {
          orderBy: { createdAt: "desc" },
          take: 20,
        },
      },
    });

    if (!account) {
      return NextResponse.json({ error: "Cuenta no encontrada." }, { status: 404 });
    }

    return NextResponse.json({ account });
  } catch (err) {
    console.error("GET /api/accounts/[id] error:", err);
    return NextResponse.json({ error: "Error cargando detalle de cuenta." }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const { id } = await context.params;
    const body = await req.json();

    const existing = await prisma.account.findFirst({ where: { id, workspaceId } });
    if (!existing) {
      return NextResponse.json({ error: "Cuenta no encontrada." }, { status: 404 });
    }

    const updated = await prisma.account.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
        ...(body.industry !== undefined ? { industry: String(body.industry).trim() } : {}),
        ...(body.segment !== undefined ? { segment: String(body.segment).trim() } : {}),
        ...(body.accountType !== undefined ? { accountType: String(body.accountType).trim() } : {}),
        ...(body.website !== undefined ? { website: String(body.website).trim() } : {}),
        ...(body.phone !== undefined ? { phone: String(body.phone).trim() } : {}),
        ...(body.email !== undefined ? { email: String(body.email).trim() } : {}),
        ...(body.city !== undefined ? { city: String(body.city).trim() } : {}),
        ...(body.country !== undefined ? { country: String(body.country).trim() } : {}),
        ...(body.annualRevenue !== undefined ? { annualRevenue: Number(body.annualRevenue) || 0 } : {}),
        ...(body.employees !== undefined ? { employees: Math.max(0, Math.round(Number(body.employees) || 0)) } : {}),
        ...(body.owner !== undefined ? { owner: String(body.owner).trim() } : {}),
        ...(body.notes !== undefined ? { notes: String(body.notes).trim() } : {}),
        ...(body.customFields !== undefined ? { customFieldsJson: JSON.stringify(body.customFields) } : {}),
      },
    });

    return NextResponse.json({ account: updated });
  } catch (err) {
    console.error("PATCH /api/accounts/[id] error:", err);
    return NextResponse.json({ error: "No se pudo actualizar la cuenta." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const { id } = await context.params;
    const existing = await prisma.account.findFirst({ where: { id, workspaceId } });
    if (!existing) {
      return NextResponse.json({ error: "Cuenta no encontrada." }, { status: 404 });
    }
    await prisma.account.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/accounts/[id] error:", err);
    return NextResponse.json({ error: "No se pudo eliminar la cuenta." }, { status: 500 });
  }
}
