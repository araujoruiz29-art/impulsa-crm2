import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { extractTemplateVariables } from "@/lib/crm-enterprise";

export async function GET() {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const templates = await prisma.emailTemplate.findMany({
      where: { workspaceId, active: true },
      orderBy: { updatedAt: "desc" },
    });
    return NextResponse.json({ templates });
  } catch (err) {
    console.error("GET /api/email-templates error:", err);
    return NextResponse.json({ error: "Error cargando plantillas de correo." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const body = await req.json();
    const name = String(body.name || "").trim();
    const subject = String(body.subject || "").trim();
    const bodyHtml = String(body.bodyHtml || "").trim();

    if (!name || !subject || !bodyHtml) {
      return NextResponse.json(
        { error: "Nombre, asunto y contenido de la plantilla son obligatorios." },
        { status: 400 }
      );
    }

    const vars = extractTemplateVariables(`${subject} ${bodyHtml}`);

    const template = await prisma.emailTemplate.create({
      data: {
        workspaceId,
        name,
        category: String(body.category || "Ventas").trim(),
        subject,
        bodyHtml,
        variablesJson: JSON.stringify(vars),
        active: true,
      },
    });

    return NextResponse.json({ template }, { status: 201 });
  } catch (err) {
    console.error("POST /api/email-templates error:", err);
    return NextResponse.json({ error: "No se pudo guardar la plantilla." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id") || "";
    if (!id) return NextResponse.json({ error: "ID requerido." }, { status: 400 });

    const existing = await prisma.emailTemplate.findFirst({ where: { id, workspaceId } });
    if (!existing) return NextResponse.json({ error: "Plantilla no encontrada." }, { status: 404 });

    await prisma.emailTemplate.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/email-templates error:", err);
    return NextResponse.json({ error: "No se pudo eliminar la plantilla." }, { status: 500 });
  }
}
