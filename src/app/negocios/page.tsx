"use client";

import React, { useEffect, useState } from "react";
import {
  Briefcase,
  Plus,
  Building2,
  User,
  Calendar,
  AlertTriangle,
  Trash2,
  X,
  TrendingUp,
} from "lucide-react";
import { formatDateCR, formatMoney } from "@/lib/format";

interface StageItem {
  id: string;
  key: string;
  label: string;
  color: string;
  dotColor: string;
  probability: number;
  isWon: boolean;
  isLost: boolean;
  requiredField: string;
}

interface DealItem {
  id: string;
  title: string;
  amount: number;
  currency: string;
  stage: string;
  probability: number;
  expectedCloseDate: string | null;
  lostReason: string;
  owner: string;
  source: string;
  notes: string;
  account?: { id: string; name: string; segment: string } | null;
  client?: { id: string; company: string; contactName: string } | null;
}

interface SimpleOption {
  id: string;
  label: string;
}

export default function NegociosPage() {
  const [stages, setStages] = useState<StageItem[]>([]);
  const [deals, setDeals] = useState<DealItem[]>([]);
  const [summary, setSummary] = useState({
    totalDeals: 0,
    openCount: 0,
    totalPipeline: 0,
    weightedForecast: 0,
    totalWon: 0,
  });
  const [accounts, setAccounts] = useState<SimpleOption[]>([]);
  const [clients, setClients] = useState<SimpleOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [blueprintError, setBlueprintError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDeal, setEditingDeal] = useState<DealItem | null>(null);
  const [form, setForm] = useState({
    title: "",
    amount: 0,
    currency: "CRC",
    stage: "NUEVO",
    probability: 20,
    expectedCloseDate: "",
    lostReason: "",
    owner: "Asesor",
    source: "WHATSAPP",
    accountId: "",
    clientId: "",
    notes: "",
  });

  const load = async () => {
    setLoading(true);
    const [dRes, aRes, cRes] = await Promise.all([
      fetch("/api/deals"),
      fetch("/api/accounts"),
      fetch("/api/clients"),
    ]);
    const [dData, aData, cData] = await Promise.all([dRes.json(), aRes.json(), cRes.json()]);
    setStages(dData.stages || []);
    setDeals(dData.deals || []);
    if (dData.summary) setSummary(dData.summary);
    setAccounts((aData.accounts || []).map((a: { id: string; name: string }) => ({ id: a.id, label: a.name })));
    setClients(
      (cData.clients || []).map((c: { id: string; contactName: string; company: string }) => ({
        id: c.id,
        label: c.contactName ? `${c.contactName} (${c.company})` : c.company,
      }))
    );
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const openNew = () => {
    setEditingDeal(null);
    setBlueprintError("");
    setForm({
      title: "",
      amount: 0,
      currency: "CRC",
      stage: stages[0]?.key || "NUEVO",
      probability: stages[0]?.probability ?? 20,
      expectedCloseDate: "",
      lostReason: "",
      owner: "Asesor",
      source: "WHATSAPP",
      accountId: "",
      clientId: "",
      notes: "",
    });
    setModalOpen(true);
  };

  const openEdit = (d: DealItem) => {
    setEditingDeal(d);
    setBlueprintError("");
    setForm({
      title: d.title,
      amount: d.amount,
      currency: d.currency || "CRC",
      stage: d.stage,
      probability: d.probability,
      expectedCloseDate: d.expectedCloseDate ? d.expectedCloseDate.slice(0, 10) : "",
      lostReason: d.lostReason || "",
      owner: d.owner || "Asesor",
      source: d.source || "WHATSAPP",
      accountId: d.account?.id || "",
      clientId: d.client?.id || "",
      notes: d.notes || "",
    });
    setModalOpen(true);
  };

  const saveDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    setBlueprintError("");
    const url = editingDeal ? `/api/deals/${editingDeal.id}` : "/api/deals";
    const method = editingDeal ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setBlueprintError(data.error || "Error guardando acuerdo.");
      return;
    }
    setModalOpen(false);
    load();
  };

  const moveDealToStage = async (dealId: string, nextStageKey: string) => {
    setBlueprintError("");
    const res = await fetch(`/api/deals/${dealId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage: nextStageKey }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBlueprintError(data.error || "No se pudo mover el acuerdo.");
      const found = deals.find((d) => d.id === dealId);
      if (found) {
        openEdit({ ...found, stage: nextStageKey });
        setBlueprintError(data.error || "");
      }
      return;
    }
    load();
  };

  const deleteDeal = async (id: string) => {
    if (!confirm("¿Eliminar este acuerdo?")) return;
    await fetch(`/api/deals/${id}`, { method: "DELETE" });
    setModalOpen(false);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <Briefcase className="w-6 h-6 text-[#0070C0]" />
            Acuerdos y Pipeline de Oportunidades
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Gestiona múltiples negocios por empresa con etapas personalizables, reglas Blueprint y pronóstico ponderado.
          </p>
        </div>
        <button
          onClick={openNew}
          className="btn-brand inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold shadow-2xs"
        >
          <Plus className="w-4 h-4" />
          Nuevo Acuerdo
        </button>
      </div>

      {/* Forecast KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="saas-kpi p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.06em]">Acuerdos Abiertos</div>
          <div className="font-display text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">{summary.openCount}</div>
        </div>
        <div className="saas-kpi p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.06em]">Valor Total Pipeline</div>
          <div className="font-display text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">{formatMoney(summary.totalPipeline)}</div>
        </div>
        <div className="saas-kpi p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.06em] flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5 text-[#0070C0]" /> Pronóstico Ponderado
          </div>
          <div className="font-display text-2xl font-bold text-[#0070C0] mt-1.5 tabular-nums">{formatMoney(summary.weightedForecast)}</div>
        </div>
        <div className="saas-kpi p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.06em]">Cerrado Ganado</div>
          <div className="font-display text-2xl font-bold text-emerald-600 mt-1.5 tabular-nums">{formatMoney(summary.totalWon)}</div>
        </div>
      </div>

      {blueprintError && !modalOpen && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{blueprintError}</span>
        </div>
      )}

      {/* Kanban Board */}
      {loading ? (
        <div className="saas-card p-12 text-center text-sm text-slate-500">
          Cargando pipeline de acuerdos...
        </div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {stages.map((st) => {
            const colDeals = deals.filter((d) => d.stage === st.key);
            const colTotal = colDeals.reduce((s, d) => s + (d.amount || 0), 0);
            return (
              <div
                key={st.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggingId) {
                    moveDealToStage(draggingId, st.key);
                    setDraggingId(null);
                  }
                }}
                className="saas-kanban-col w-72 shrink-0 p-3 flex flex-col max-h-[70vh]"
              >
                <div className="flex items-center justify-between mb-2 px-1">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${st.dotColor}`} />
                    <span className="font-semibold text-sm text-slate-800">{st.label}</span>
                    <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600 font-semibold tabular-nums">
                      {colDeals.length}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-slate-500 tabular-nums">{st.probability}%</span>
                </div>
                <div className="text-xs font-semibold text-slate-500 px-1 mb-3 flex items-center justify-between tabular-nums">
                  <span>{formatMoney(colTotal)}</span>
                  {st.requiredField && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                      Blueprint: {st.requiredField}
                    </span>
                  )}
                </div>

                <div className="space-y-2.5 overflow-y-auto flex-1 pr-0.5">
                  {colDeals.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                      Arrastra un acuerdo aquí
                    </div>
                  ) : (
                    colDeals.map((d) => (
                      <div
                        key={d.id}
                        draggable
                        onDragStart={() => setDraggingId(d.id)}
                        onClick={() => openEdit(d)}
                        className="saas-card saas-card-interactive p-3 cursor-pointer space-y-2"
                      >
                        <div className="font-semibold text-sm text-slate-900 leading-snug">{d.title}</div>
                        <div className="text-sm font-bold text-[#0070C0] tabular-nums">
                          {formatMoney(d.amount, d.currency)}
                          <span className="text-xs font-normal text-slate-400 ml-1.5">({d.probability}%)</span>
                        </div>
                        <div className="space-y-1 text-xs text-slate-500">
                          {d.account && (
                            <div className="flex items-center gap-1.5 truncate">
                              <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">{d.account.name}</span>
                            </div>
                          )}
                          {d.client && (
                            <div className="flex items-center gap-1.5 truncate">
                              <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">{d.client.contactName || d.client.company}</span>
                            </div>
                          )}
                          {d.expectedCloseDate && (
                            <div className="flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>Cierre: {formatDateCR(d.expectedCloseDate)}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editingDeal ? "Editar Acuerdo" : "Nuevo Acuerdo / Oportunidad"}
              </h2>
              <button onClick={() => setModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-700 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={saveDeal} className="space-y-3.5 mt-4 text-sm">
              {blueprintError && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium">
                  {blueprintError}
                </div>
              )}
              <div>
                <label className="text-xs font-semibold text-slate-600">Título del Acuerdo *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Ej. Renovación anual de uniformes 2026"
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Monto</label>
                  <input
                    type="number"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Moneda</label>
                  <select
                    value={form.currency}
                    onChange={(e) => setForm({ ...form, currency: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="CRC">CRC (₡)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Etapa</label>
                  <select
                    value={form.stage}
                    onChange={(e) => {
                      const st = stages.find((s) => s.key === e.target.value);
                      setForm({
                        ...form,
                        stage: e.target.value,
                        probability: st ? st.probability : form.probability,
                      });
                    }}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    {stages.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.label} ({s.probability}%)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Probabilidad (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={form.probability}
                    onChange={(e) => setForm({ ...form, probability: Number(e.target.value) })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Cuenta / Empresa</label>
                  <select
                    value={form.accountId}
                    onChange={(e) => setForm({ ...form, accountId: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="">Sin cuenta vinculada</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Contacto Principal</label>
                  <select
                    value={form.clientId}
                    onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="">Sin contacto vinculado</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Fecha Estimada de Cierre</label>
                  <input
                    type="date"
                    value={form.expectedCloseDate}
                    onChange={(e) => setForm({ ...form, expectedCloseDate: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Responsable</label>
                  <input
                    value={form.owner}
                    onChange={(e) => setForm({ ...form, owner: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              {form.stage === "PERDIDO" && (
                <div>
                  <label className="text-xs font-semibold text-rose-600">Motivo de pérdida (Blueprint)</label>
                  <input
                    value={form.lostReason}
                    onChange={(e) => setForm({ ...form, lostReason: e.target.value })}
                    placeholder="Ej. Precio, competencia, presupuesto pospuesto..."
                    className="w-full mt-1 px-3 py-2 border border-rose-200 rounded-xl"
                  />
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-slate-600">Notas</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                {editingDeal ? (
                  <button
                    type="button"
                    onClick={() => deleteDeal(editingDeal.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Eliminar
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-medium"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#0070C0] hover:bg-[#005a9c] text-white font-semibold"
                  >
                    Guardar Acuerdo
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
