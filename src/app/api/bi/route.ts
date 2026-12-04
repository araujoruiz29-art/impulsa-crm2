import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { ensureWorkspacePipelineStages } from "@/lib/crm-enterprise";

export async function GET() {
  try {
    const workspaceId = await getActiveWorkspaceId();

    const [stages, deals, clients, accounts, tickets, quotes, emailCampaigns, waCampaigns] =
      await Promise.all([
        ensureWorkspacePipelineStages(workspaceId),
        prisma.deal.findMany({ where: { workspaceId } }),
        prisma.client.findMany({ where: { workspaceId } }),
        prisma.account.findMany({ where: { workspaceId } }),
        prisma.supportTicket.findMany({ where: { workspaceId } }),
        prisma.quote.findMany({ where: { workspaceId } }),
        prisma.emailCampaign.findMany({ where: { workspaceId } }),
        prisma.campaign.findMany({ where: { workspaceId } }),
      ]);

    const wonKeys = new Set(stages.filter((s) => s.isWon).map((s) => s.key));
    const lostKeys = new Set(stages.filter((s) => s.isLost).map((s) => s.key));

    // 1. Forecast & Pipeline KPIs
    let openPipelineValue = 0;
    let weightedForecast = 0;
    let wonValue = 0;
    let wonCount = 0;
    let lostCount = 0;
    let openDealsCount = 0;

    for (const d of deals) {
      if (wonKeys.has(d.stage) || d.stage === "GANADO") {
        wonValue += d.amount || 0;
        wonCount++;
      } else if (lostKeys.has(d.stage) || d.stage === "PERDIDO") {
        lostCount++;
      } else {
        openDealsCount++;
        openPipelineValue += d.amount || 0;
        weightedForecast += ((d.amount || 0) * (d.probability || 0)) / 100;
      }
    }

    // Fallback to client estimatedValue if workspace hasn't created Deals yet
    const clientWonValue = clients
      .filter((c) => c.stage === "GANADO")
      .reduce((sum, c) => sum + (c.estimatedValue || 0), 0);

    const closedTotal = wonCount + lostCount;
    const winRate = closedTotal > 0 ? Math.round((wonCount / closedTotal) * 100) : 0;

    const leadsCount = clients.filter((c) => c.recordType === "LEAD").length;
    const contactsCount = clients.filter((c) => c.recordType === "CONTACTO").length;
    const leadConversionRate =
      clients.length > 0 ? Math.round((contactsCount / clients.length) * 100) : 0;

    // 2. Funnel by Stage (combining Deals, falling back to Clients if no Deals)
    const useDealsForFunnel = deals.length > 0;
    const funnel = stages.map((st) => {
      if (useDealsForFunnel) {
        const items = deals.filter((d) => d.stage === st.key);
        const total = items.reduce((s, d) => s + (d.amount || 0), 0);
        const weighted = items.reduce((s, d) => s + ((d.amount || 0) * (d.probability || 0)) / 100, 0);
        return {
          key: st.key,
          label: st.label,
          dotColor: st.dotColor,
          probability: st.probability,
          count: items.length,
          value: total,
          weighted: Math.round(weighted),
        };
      } else {
        const items = clients.filter((c) => c.stage === st.key);
        const total = items.reduce((s, c) => s + (c.estimatedValue || 0), 0);
        const weighted = (total * st.probability) / 100;
        return {
          key: st.key,
          label: st.label,
          dotColor: st.dotColor,
          probability: st.probability,
          count: items.length,
          value: total,
          weighted: Math.round(weighted),
        };
      }
    });

    // 3. Seller Leaderboard
    const sellerMap: Record<
      string,
      { owner: string; deals: number; won: number; wonValue: number; forecast: number; leads: number }
    > = {};

    for (const d of deals) {
      const owner = d.owner || "Sin asignar";
      if (!sellerMap[owner]) {
        sellerMap[owner] = { owner, deals: 0, won: 0, wonValue: 0, forecast: 0, leads: 0 };
      }
      sellerMap[owner].deals++;
      if (wonKeys.has(d.stage) || d.stage === "GANADO") {
        sellerMap[owner].won++;
        sellerMap[owner].wonValue += d.amount || 0;
      } else if (!lostKeys.has(d.stage) && d.stage !== "PERDIDO") {
        sellerMap[owner].forecast += ((d.amount || 0) * (d.probability || 0)) / 100;
      }
    }

    for (const c of clients) {
      const owner = c.assignedTo || "Sin asignar";
      if (!sellerMap[owner]) {
        sellerMap[owner] = { owner, deals: 0, won: 0, wonValue: 0, forecast: 0, leads: 0 };
      }
      sellerMap[owner].leads++;
    }

    const sellers = Object.values(sellerMap)
      .map((s) => ({
        ...s,
        forecast: Math.round(s.forecast),
        winRate: s.deals > 0 ? Math.round((s.won / s.deals) * 100) : 0,
      }))
      .sort((a, b) => b.wonValue + b.forecast - (a.wonValue + a.forecast));

    // 4. Performance by Source / Channel
    const sourceMap: Record<string, { source: string; leads: number; deals: number; wonValue: number }> = {};
    for (const c of clients) {
      const src = c.source || "MANUAL";
      if (!sourceMap[src]) sourceMap[src] = { source: src, leads: 0, deals: 0, wonValue: 0 };
      sourceMap[src].leads++;
      if (c.stage === "GANADO" && deals.length === 0) {
        sourceMap[src].wonValue += c.estimatedValue || 0;
      }
    }
    for (const d of deals) {
      const src = d.source || "WHATSAPP";
      if (!sourceMap[src]) sourceMap[src] = { source: src, leads: 0, deals: 0, wonValue: 0 };
      sourceMap[src].deals++;
      if (wonKeys.has(d.stage) || d.stage === "GANADO") {
        sourceMap[src].wonValue += d.amount || 0;
      }
    }
    const bySource = Object.values(sourceMap).sort((a, b) => b.wonValue - a.wonValue || b.leads - a.leads);

    // 5. Anomaly Detection (Zoho Zia-style operational alerts)
    const now = Date.now();
    const staleThresholdMs = 14 * 24 * 60 * 60 * 1000;
    const anomalies: Array<{
      severity: "ALTA" | "MEDIA";
      type: string;
      title: string;
      detail: string;
      href: string;
    }> = [];

    const staleDeals = deals.filter(
      (d) =>
        !wonKeys.has(d.stage) &&
        !lostKeys.has(d.stage) &&
        now - new Date(d.updatedAt).getTime() > staleThresholdMs
    );
    if (staleDeals.length > 0) {
      anomalies.push({
        severity: "ALTA",
        type: "PIPELINE",
        title: `${staleDeals.length} acuerdo(s) estancado(s) por más de 14 días`,
        detail: `Valor en riesgo: ${staleDeals.reduce((s, d) => s + (d.amount || 0), 0).toLocaleString("es-CR")}. Revisa seguimiento o actualiza etapa.`,
        href: "/negocios",
      });
    }

    const overdueTickets = tickets.filter(
      (t) =>
        t.status !== "RESUELTO" &&
        t.status !== "CERRADO" &&
        t.slaDueAt &&
        new Date(t.slaDueAt).getTime() < now
    );
    if (overdueTickets.length > 0) {
      anomalies.push({
        severity: "ALTA",
        type: "SOPORTE",
        title: `${overdueTickets.length} ticket(s) con SLA vencido`,
        detail: "Hay solicitudes de clientes fuera del tiempo comprometido de resolución.",
        href: "/soporte",
      });
    }

    const hotUntouchedLeads = clients.filter(
      (c) => c.recordType === "LEAD" && c.stage === "NUEVO" && c.qualificationScore >= 60
    );
    if (hotUntouchedLeads.length > 0) {
      anomalies.push({
        severity: "MEDIA",
        type: "LEADS",
        title: `${hotUntouchedLeads.length} lead(s) caliente(s) aún en etapa Nuevo`,
        detail: "Prioriza contacto inmediato o conviértelos en Cuenta + Oportunidad.",
        href: "/clientes",
      });
    }

    // 6. Support & Marketing Snapshot
    const openTickets = tickets.filter((t) => t.status !== "RESUELTO" && t.status !== "CERRADO").length;
    const resolvedTickets = tickets.filter((t) => t.status === "RESUELTO" || t.status === "CERRADO").length;
    const totalQuotesApproved = quotes
      .filter((q) => q.status === "APROBADA")
      .reduce((s, q) => s + (q.total || 0), 0);

    return NextResponse.json({
      kpis: {
        accountsCount: accounts.length,
        leadsCount,
        contactsCount,
        leadConversionRate,
        openDealsCount,
        openPipelineValue,
        weightedForecast: Math.round(weightedForecast),
        wonValue: wonValue || clientWonValue,
        winRate,
        openTickets,
        resolvedTickets,
        overdueTicketsCount: overdueTickets.length,
        totalQuotesApproved,
        emailCampaignsSent: emailCampaigns.filter((c) => c.status === "ENVIADA").length,
        waCampaignsSent: waCampaigns.length,
      },
      funnel,
      sellers,
      bySource,
      anomalies,
    });
  } catch (err) {
    console.error("GET /api/bi error:", err);
    return NextResponse.json({ error: "Error generando analítica BI." }, { status: 500 });
  }
}
