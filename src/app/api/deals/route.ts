import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { ensureWorkspacePipelineStages } from "@/lib/crm-enterprise";

export async function GET(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    const stage = (searchParams.get("stage") || "").trim();
    const owner = (searchParams.get("owner") || "").trim();
    const accountId = (searchParams.get("accountId") || "").trim();

    const [stages, deals] = await Promise.all([
      ensureWorkspacePipelineStages(workspaceId),
      prisma.deal.findMany({
        where: {
          workspaceId,
          ...(stage && stage !== "ALL" ? { stage } : {}),
          ...(owner && owner !== "ALL" ? { owner } : {}),
          ...(accountId ? { accountId } : {}),
          ...(q
            ? {
                OR: [
                  { title: { contains: q } },
                  { owner: { contains: q } },
                  { notes: { contains: q } },
                ],
              }
            : {}),
        },
        include: {
          account: { select: { id: true, name: true, segment: true, industry: true } },
          client: { select: { id: true, company: true, contactName: true, phone: true, email: true } },
        },
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    const wonKeys = new Set(stages.filter((s) => s.isWon).map((s) => s.key));
    const lostKeys = new Set(stages.filter((s) => s.isLost).map((s) => s.key));

    let totalPipeline = 0;
    let weightedForecast = 0;
    let totalWon = 0;
    let openCount = 0;

    for (const d of deals) {
      if (wonKeys.has(d.stage) || d.stage === "GANADO") {
        totalWon += d.amount || 0;
      } else if (!lostKeys.has(d.stage) && d.stage !== "PERDIDO") {
        openCount++;
        totalPipeline += d.amount || 0;
        weightedForecast += ((d.amount || 0) * (d.probability || 0)) / 100;
      }
    }

    return NextResponse.json({
      stages,
      deals,
      summary: {
        totalDeals: deals.length,
        openCount,
        totalPipeline,
        weightedForecast: Math.round(weightedForecast * 100) / 100,
        totalWon,
      },
    });
  } catch (err) {
    console.error("GET /api/deals error:", err);
    return NextResponse.json({ error: "Error cargando acuerdos." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const body = await req.json();
    const title = String(body.title || "").trim();
    if (!title) {
      return NextResponse.json({ error: "El título del acuerdo es obligatorio." }, { status: 400 });
    }

    const stages = await ensureWorkspacePipelineStages(workspaceId);
    const stageKey = String(body.stage || stages[0]?.key || "NUEVO").trim();
    const matchedStage = stages.find((s) => s.key === stageKey);

    const amount = Number(body.amount) || 0;
    const probability =
      body.probability !== undefined && body.probability !== ""
        ? Math.max(0, Math.min(100, Math.round(Number(body.probability))))
        : matchedStage?.probability ?? 20;

    const deal = await prisma.deal.create({
      data: {
        workspaceId,
        title,
        amount,
        currency: String(body.currency || "CRC").trim(),
        stage: stageKey,
        probability,
        expectedCloseDate: body.expectedCloseDate ? new Date(body.expectedCloseDate) : null,
        closedAt: matchedStage?.isWon || matchedStage?.isLost ? new Date() : null,
        lostReason: String(body.lostReason || "").trim(),
        owner: String(body.owner || "Asesor").trim(),
        source: String(body.source || "WHATSAPP").trim(),
        notes: String(body.notes || "").trim(),
        accountId: body.accountId ? String(body.accountId) : null,
        clientId: body.clientId ? String(body.clientId) : null,
        customFieldsJson:
          typeof body.customFields === "object" && body.customFields !== null
            ? JSON.stringify(body.customFields)
            : "{}",
      },
      include: {
        account: { select: { id: true, name: true, segment: true } },
        client: { select: { id: true, company: true, contactName: true } },
      },
    });

    if (deal.clientId) {
      await prisma.activity.create({
        data: {
          workspaceId,
          clientId: deal.clientId,
          type: "NOTA",
          title: `Nuevo acuerdo creado: ${deal.title}`,
          description: `Monto: ${deal.amount} ${deal.currency} · Etapa: ${deal.stage} (${deal.probability}%).`,
          completed: true,
        },
      });
    }

    return NextResponse.json({ deal }, { status: 201 });
  } catch (err) {
    console.error("POST /api/deals error:", err);
    return NextResponse.json({ error: "No se pudo crear el acuerdo." }, { status: 500 });
  }
}
