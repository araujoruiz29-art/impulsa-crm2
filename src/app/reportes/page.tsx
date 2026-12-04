"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  TrendingUp,
  AlertTriangle,
  Users,
  Building2,
  LifeBuoy,
  RefreshCw,
  ArrowRight,
  Target,
} from "lucide-react";
import { formatMoney } from "@/lib/format";

interface BiPayload {
  kpis: {
    accountsCount: number;
    leadsCount: number;
    contactsCount: number;
    leadConversionRate: number;
    openDealsCount: number;
    openPipelineValue: number;
    weightedForecast: number;
    wonValue: number;
    winRate: number;
    openTickets: number;
    resolvedTickets: number;
    overdueTicketsCount: number;
    totalQuotesApproved: number;
    emailCampaignsSent: number;
    waCampaignsSent: number;
  };
  funnel: Array<{
    key: string;
    label: string;
    dotColor: string;
    probability: number;
    count: number;
    value: number;
    weighted: number;
  }>;
  sellers: Array<{
    owner: string;
    deals: number;
    won: number;
    wonValue: number;
    forecast: number;
    leads: number;
    winRate: number;
  }>;
  bySource: Array<{
    source: string;
    leads: number;
    deals: number;
    wonValue: number;
  }>;
  anomalies: Array<{
    severity: "ALTA" | "MEDIA";
    type: string;
    title: string;
    detail: string;
    href: string;
  }>;
}

export default function ReportesBiPage() {
  const [data, setData] = useState<BiPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const res = await fetch("/api/bi");
    const json = await res.json();
    setData(json);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  if (loading || !data) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
        Calculando analítica BI y pronósticos de ventas...
      </div>
    );
  }

  const maxFunnelVal = Math.max(1, ...data.funnel.map((f) => f.value || f.count));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-[#0070C0]" />
            Business Intelligence y Pronósticos
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Pronóstico ponderado de ingresos, embudo de conversión, rendimiento por vendedor y detección de anomalías.
          </p>
        </div>
        <button
          onClick={load}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Actualizar Datos
        </button>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="saas-kpi p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.06em] flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-[#0070C0]" /> Pronóstico Ponderado
          </div>
          <div className="font-display text-2xl font-bold text-[#0070C0] mt-1.5 tabular-nums">
            {formatMoney(data.kpis.weightedForecast)}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            Pipeline bruto: {formatMoney(data.kpis.openPipelineValue)}
          </div>
        </div>

        <div className="saas-kpi p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.06em] flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 text-emerald-600" /> Ventas Ganadas
          </div>
          <div className="font-display text-2xl font-bold text-emerald-600 mt-1.5 tabular-nums">{formatMoney(data.kpis.wonValue)}</div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">Tasa de cierre (Win Rate): {data.kpis.winRate}%</div>
        </div>

        <div className="saas-kpi p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.06em] flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-indigo-600" /> Cuentas y Conversión
          </div>
          <div className="font-display text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
            {data.kpis.accountsCount} <span className="text-sm font-normal text-slate-400">cuentas</span>
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            Leads: {data.kpis.leadsCount} · Contactos: {data.kpis.contactsCount} ({data.kpis.leadConversionRate}%)
          </div>
        </div>

        <div className="saas-kpi p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.06em] flex items-center gap-1.5">
            <LifeBuoy className="w-3.5 h-3.5 text-amber-600" /> Soporte y Campañas
          </div>
          <div className="font-display text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
            {data.kpis.openTickets} <span className="text-sm font-normal text-slate-400">tickets activos</span>
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            SLA vencido: {data.kpis.overdueTicketsCount} · Campañas: {data.kpis.emailCampaignsSent + data.kpis.waCampaignsSent}
          </div>
        </div>
      </div>

      {/* Anomaly Detection Alerts */}
      {data.anomalies.length > 0 && (
        <div className="saas-card p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            Control de Anomalías y Riesgos Comerciales
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {data.anomalies.map((a, idx) => (
              <Link
                key={idx}
                href={a.href}
                className={`p-3.5 rounded-xl border transition flex flex-col justify-between gap-2 ${
                  a.severity === "ALTA"
                    ? "bg-rose-50/70 border-rose-200 hover:border-rose-300"
                    : "bg-amber-50/70 border-amber-200 hover:border-amber-300"
                }`}
              >
                <div>
                  <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-white/80 text-slate-700">
                    {a.type}
                  </span>
                  <div className="font-semibold text-sm text-slate-900 mt-1.5">{a.title}</div>
                  <p className="text-xs text-slate-600 mt-0.5">{a.detail}</p>
                </div>
                <div className="text-xs font-semibold text-[#0070C0] inline-flex items-center gap-1">
                  Revisar ahora <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Funnel Visualization & Source ROI */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="saas-card p-5 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900">Embudo de Conversión y Pronóstico por Etapa</h2>
          <div className="space-y-3">
            {data.funnel.map((st) => {
              const pct = Math.max(6, Math.round(((st.value || st.count) / maxFunnelVal) * 100));
              return (
                <div key={st.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${st.dotColor}`} />
                      {st.label} ({st.count})
                    </span>
                    <span className="text-slate-600 tabular-nums">
                      <strong className="text-slate-900">{formatMoney(st.value)}</strong> · Pond:{" "}
                      {formatMoney(st.weighted)}
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${st.dotColor} transition-all`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="saas-card p-5 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900">Rendimiento por Canal / Origen</h2>
          {data.bySource.length === 0 ? (
            <p className="text-xs text-slate-500">Sin datos de origen todavía.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-slate-500 border-b border-slate-200 uppercase">
                  <tr>
                    <th className="py-2">Canal</th>
                    <th className="py-2 text-right">Leads</th>
                    <th className="py-2 text-right">Acuerdos</th>
                    <th className="py-2 text-right">Ventas Ganadas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.bySource.map((s) => (
                    <tr key={s.source}>
                      <td className="py-2.5 font-semibold text-slate-800">{s.source}</td>
                      <td className="py-2.5 text-right text-slate-600">{s.leads}</td>
                      <td className="py-2.5 text-right text-slate-600">{s.deals}</td>
                      <td className="py-2.5 text-right font-bold text-emerald-600">
                        {formatMoney(s.wonValue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Seller Leaderboard */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Users className="w-4 h-4 text-[#0070C0]" />
          Desempeño por Vendedor
        </h2>
        {data.sellers.length === 0 ? (
          <p className="text-xs text-slate-500">No hay actividad de vendedores registrada aún.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Asesor</th>
                  <th className="px-4 py-2.5 text-right">Leads</th>
                  <th className="px-4 py-2.5 text-right">Acuerdos</th>
                  <th className="px-4 py-2.5 text-right">Ganados</th>
                  <th className="px-4 py-2.5 text-right">Tasa Cierre</th>
                  <th className="px-4 py-2.5 text-right">Pronóstico</th>
                  <th className="px-4 py-2.5 text-right">Ventas Cerradas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.sellers.map((s) => (
                  <tr key={s.owner} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-900">{s.owner}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{s.leads}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{s.deals}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{s.won}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-800">{s.winRate}%</td>
                    <td className="px-4 py-3 text-right font-semibold text-[#0070C0]">
                      {formatMoney(s.forecast)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-600">
                      {formatMoney(s.wonValue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
