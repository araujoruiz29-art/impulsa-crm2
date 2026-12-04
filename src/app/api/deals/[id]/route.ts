import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { ensureWorkspacePipelineStages } from "@/lib/crm-enterprise";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const { id } = await context.params;
    const body = await req.json();

    const existing = await prisma.deal.findFirst({ where: { id, workspaceId } });
    if (!existing) {
      return NextResponse.json({ error: "Acuerdo no encontrado." }, { status: 404 });
    }

    const stages = await ensureWorkspacePipelineStages(workspaceId);
    const nextStageKey = body.stage !== undefined ? String(body.stage).trim() : existing.stage;
    const targetStage = stages.find((s) => s.key === nextStageKey);

    const nextAmount = body.amount !== undefined ? Number(body.amount) || 0 : existing.amount;
    const nextCloseDate =
      body.expectedCloseDate !== undefined
        ? body.expectedCloseDate
          ? new Date(body.expectedCloseDate)
          : null
        : existing.expectedCloseDate;
    const nextLostReason = body.lostReason !== undefined ? String(body.lostReason).trim() : existing.lostReason;

    // Blueprint transition rule check (if configured on target stage)
    if (body.stage !== undefined && body.stage !== existing.stage && targetStage?.requiredField && !body.bypassBlueprint) {
      if (targetStage.requiredField === "amount" && nextAmount <= 0) {
        return NextResponse.json(
          {
            error: `Regla Blueprint: Para pasar a "${targetStage.label}" debes definir un monto mayor a 0.`,
            requiredField: "amount",
          },
          { status: 422 }
        );
      }
      if (targetStage.requiredField === "expectedCloseDate" && !nextCloseDate) {
        return NextResponse.json(
          {
            error: `Regla Blueprint: Para pasar a "${targetStage.label}" debes indicar una fecha estimada de cierre.`,
            requiredField: "expectedCloseDate",
          },
          { status: 422 }
        );
      }
      if (targetStage.requiredField === "lostReason" && !nextLostReason) {
        return NextResponse.json(
          {
            error: `Regla Blueprint: Para pasar a "${targetStage.label}" debes registrar el motivo de pérdida.`,
            requiredField: "lostReason",
          },
          { status: 422 }
        );
      }
    }

    const nextProbability =
      body.probability !== undefined
        ? Math.max(0, Math.min(100, Math.round(Number(body.probability))))
        : body.stage !== undefined && targetStage
        ? targetStage.probability
        : existing.probability;

    const isClosedNow = Boolean(targetStage?.isWon || targetStage?.isLost || nextStageKey === "GANADO" || nextStageKey === "PERDIDO");

    const deal = await prisma.deal.update({
      where: { id },
      data: {
        ...(body.title !== undefined ? { title: String(body.title).trim() } : {}),
        amount: nextAmount,
        ...(body.currency !== undefined ? { currency: String(body.currency).trim() } : {}),
        stage: nextStageKey,
        probability: nextProbability,
        expectedCloseDate: nextCloseDate,
        closedAt: isClosedNow ? existing.closedAt || new Date() : null,
        lostReason: nextLostReason,
        ...(body.owner !== undefined ? { owner: String(body.owner).trim() } : {}),
        ...(body.source !== undefined ? { source: String(body.source).trim() } : {}),
        ...(body.notes !== undefined ? { notes: String(body.notes).trim() } : {}),
        ...(body.accountId !== undefined ? { accountId: body.accountId ? String(body.accountId) : null } : {}),
        ...(body.clientId !== undefined ? { clientId: body.clientId ? String(body.clientId) : null } : {}),
        ...(body.customFields !== undefined ? { customFieldsJson: JSON.stringify(body.customFields) } : {}),
      },
      include: {
        account: { select: { id: true, name: true, segment: true } },
        client: { select: { id: true, company: true, contactName: true } },
      },
    });

    return NextResponse.json({ deal });
  } catch (err) {
    console.error("PATCH /api/deals/[id] error:", err);
    return NextResponse.json({ error: "No se pudo actualizar el acuerdo." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const { id } = await context.params;
    const existing = await prisma.deal.findFirst({ where: { id, workspaceId } });
    if (!existing) {
      return NextResponse.json({ error: "Acuerdo no encontrado." }, { status: 404 });
    }
    await prisma.deal.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/deals/[id] error:", err);
    return NextResponse.json({ error: "No se pudo eliminar el acuerdo." }, { status: 500 });
  }
}
