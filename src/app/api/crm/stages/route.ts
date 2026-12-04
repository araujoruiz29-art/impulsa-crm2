import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { ensureWorkspacePipelineStages } from "@/lib/crm-enterprise";

export async function GET() {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const stages = await ensureWorkspacePipelineStages(workspaceId);
    return NextResponse.json({ stages });
  } catch (err) {
    console.error("GET /api/crm/stages error:", err);
    return NextResponse.json({ error: "Error cargando etapas." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const body = await req.json();
    const label = String(body.label || "").trim();
    if (!label) {
      return NextResponse.json({ error: "El nombre de la etapa es obligatorio." }, { status: 400 });
    }

    const rawKey = String(body.key || label)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .replace(/^_|_$/g, "")
      .toUpperCase()
      .slice(0, 32);

    const existingCount = await prisma.pipelineStage.count({ where: { workspaceId } });

    const stage = await prisma.pipelineStage.create({
      data: {
        workspaceId,
        key: rawKey || `ETAPA_${Date.now()}`,
        label,
        color: String(body.color || "bg-sky-100 text-sky-800 border-sky-200"),
        dotColor: String(body.dotColor || "bg-sky-500"),
        probability: Math.max(0, Math.min(100, Math.round(Number(body.probability) || 25))),
        sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) : existingCount,
        isWon: Boolean(body.isWon),
        isLost: Boolean(body.isLost),
        requiredField: String(body.requiredField || "").trim(),
        active: true,
      },
    });

    return NextResponse.json({ stage }, { status: 201 });
  } catch (err) {
    console.error("POST /api/crm/stages error:", err);
    return NextResponse.json({ error: "No se pudo crear la etapa (verifica que la clave no esté repetida)." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const body = await req.json();
    const id = String(body.id || "");
    if (!id) {
      return NextResponse.json({ error: "ID de etapa requerido." }, { status: 400 });
    }

    const existing = await prisma.pipelineStage.findFirst({ where: { id, workspaceId } });
    if (!existing) {
      return NextResponse.json({ error: "Etapa no encontrada." }, { status: 404 });
    }

    const stage = await prisma.pipelineStage.update({
      where: { id },
      data: {
        ...(body.label !== undefined ? { label: String(body.label).trim() } : {}),
        ...(body.probability !== undefined
          ? { probability: Math.max(0, Math.min(100, Math.round(Number(body.probability)))) }
          : {}),
        ...(body.sortOrder !== undefined ? { sortOrder: Number(body.sortOrder) } : {}),
        ...(body.requiredField !== undefined ? { requiredField: String(body.requiredField).trim() } : {}),
        ...(body.dotColor !== undefined ? { dotColor: String(body.dotColor) } : {}),
        ...(body.color !== undefined ? { color: String(body.color) } : {}),
        ...(body.isWon !== undefined ? { isWon: Boolean(body.isWon) } : {}),
        ...(body.isLost !== undefined ? { isLost: Boolean(body.isLost) } : {}),
        ...(body.active !== undefined ? { active: Boolean(body.active) } : {}),
      },
    });

    return NextResponse.json({ stage });
  } catch (err) {
    console.error("PATCH /api/crm/stages error:", err);
    return NextResponse.json({ error: "No se pudo actualizar la etapa." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id") || "";
    if (!id) return NextResponse.json({ error: "ID requerido." }, { status: 400 });

    const existing = await prisma.pipelineStage.findFirst({ where: { id, workspaceId } });
    if (!existing) return NextResponse.json({ error: "Etapa no encontrada." }, { status: 404 });

    await prisma.pipelineStage.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/crm/stages error:", err);
    return NextResponse.json({ error: "No se pudo eliminar la etapa." }, { status: 500 });
  }
}
