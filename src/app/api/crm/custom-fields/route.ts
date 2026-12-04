import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveWorkspaceId } from "@/lib/workspace";

export async function GET(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const { searchParams } = new URL(req.url);
    const entityType = (searchParams.get("entityType") || "").trim().toUpperCase();

    const fields = await prisma.customFieldDefinition.findMany({
      where: {
        workspaceId,
        active: true,
        ...(entityType && entityType !== "ALL" ? { entityType } : {}),
      },
      orderBy: [{ entityType: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
    });

    return NextResponse.json({ fields });
  } catch (err) {
    console.error("GET /api/crm/custom-fields error:", err);
    return NextResponse.json({ error: "Error cargando campos personalizados." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const body = await req.json();
    const label = String(body.label || "").trim();
    const entityType = String(body.entityType || "ACCOUNT").trim().toUpperCase();
    if (!label) {
      return NextResponse.json({ error: "La etiqueta del campo es obligatoria." }, { status: 400 });
    }

    const key =
      String(body.key || label)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9]+/g, "_")
        .replace(/^_|_$/g, "")
        .toLowerCase()
        .slice(0, 40) || `campo_${Date.now()}`;

    const options = Array.isArray(body.options)
      ? body.options.map((o: unknown) => String(o).trim()).filter(Boolean)
      : String(body.optionsText || "")
          .split(",")
          .map((o) => o.trim())
          .filter(Boolean);

    const field = await prisma.customFieldDefinition.create({
      data: {
        workspaceId,
        entityType: ["ACCOUNT", "CLIENT", "DEAL", "TICKET"].includes(entityType) ? entityType : "ACCOUNT",
        key,
        label,
        fieldType: ["TEXT", "NUMBER", "SELECT", "DATE", "BOOLEAN"].includes(String(body.fieldType).toUpperCase())
          ? String(body.fieldType).toUpperCase()
          : "TEXT",
        optionsJson: JSON.stringify(options),
        required: Boolean(body.required),
        sortOrder: Number(body.sortOrder) || 0,
        active: true,
      },
    });

    return NextResponse.json({ field }, { status: 201 });
  } catch (err) {
    console.error("POST /api/crm/custom-fields error:", err);
    return NextResponse.json(
      { error: "No se pudo crear el campo (verifica que no exista uno con el mismo nombre)." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id") || "";
    if (!id) return NextResponse.json({ error: "ID requerido." }, { status: 400 });

    const existing = await prisma.customFieldDefinition.findFirst({ where: { id, workspaceId } });
    if (!existing) return NextResponse.json({ error: "Campo no encontrado." }, { status: 404 });

    await prisma.customFieldDefinition.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/crm/custom-fields error:", err);
    return NextResponse.json({ error: "No se pudo eliminar el campo." }, { status: 500 });
  }
}
