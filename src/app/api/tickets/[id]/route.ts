import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveWorkspaceId } from "@/lib/workspace";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const { id } = await context.params;
    const body = await req.json();

    const existing = await prisma.supportTicket.findFirst({ where: { id, workspaceId } });
    if (!existing) {
      return NextResponse.json({ error: "Ticket no encontrado." }, { status: 404 });
    }

    const nextStatus = body.status !== undefined ? String(body.status).trim() : existing.status;
    const isResolved = nextStatus === "RESUELTO" || nextStatus === "CERRADO";
    const isResponded = nextStatus !== "ABIERTO";

    const ticket = await prisma.supportTicket.update({
      where: { id },
      data: {
        ...(body.subject !== undefined ? { subject: String(body.subject).trim() } : {}),
        ...(body.description !== undefined ? { description: String(body.description).trim() } : {}),
        status: nextStatus,
        ...(body.priority !== undefined ? { priority: String(body.priority).trim() } : {}),
        ...(body.category !== undefined ? { category: String(body.category).trim() } : {}),
        ...(body.assignedTo !== undefined ? { assignedTo: String(body.assignedTo).trim() } : {}),
        ...(body.escalated !== undefined ? { escalated: Boolean(body.escalated) } : {}),
        ...(body.resolutionNotes !== undefined ? { resolutionNotes: String(body.resolutionNotes).trim() } : {}),
        ...(isResponded && !existing.firstResponseAt ? { firstResponseAt: new Date() } : {}),
        ...(isResolved && !existing.resolvedAt ? { resolvedAt: new Date() } : {}),
        ...(!isResolved && existing.resolvedAt ? { resolvedAt: null } : {}),
      },
      include: {
        account: { select: { id: true, name: true } },
        client: { select: { id: true, company: true, contactName: true } },
      },
    });

    return NextResponse.json({ ticket });
  } catch (err) {
    console.error("PATCH /api/tickets/[id] error:", err);
    return NextResponse.json({ error: "No se pudo actualizar el ticket." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const { id } = await context.params;
    const existing = await prisma.supportTicket.findFirst({ where: { id, workspaceId } });
    if (!existing) {
      return NextResponse.json({ error: "Ticket no encontrado." }, { status: 404 });
    }
    await prisma.supportTicket.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/tickets/[id] error:", err);
    return NextResponse.json({ error: "No se pudo eliminar el ticket." }, { status: 500 });
  }
}
