"use client";

import React, { useEffect, useState } from "react";
import {
  LifeBuoy,
  Plus,
  Search,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  X,
  ArrowUpCircle,
} from "lucide-react";
import { formatDateCR } from "@/lib/format";

interface TicketItem {
  id: string;
  number: number;
  subject: string;
  description: string;
  status: string;
  priority: string;
  category: string;
  channel: string;
  assignedTo: string;
  slaHours: number;
  slaDueAt: string | null;
  escalated: boolean;
  resolutionNotes: string;
  createdAt: string;
  account?: { id: string; name: string } | null;
  client?: { id: string; company: string; contactName: string } | null;
}

interface SimpleOption {
  id: string;
  label: string;
}

const PRIORITY_STYLE: Record<string, string> = {
  URGENTE: "bg-rose-100 text-rose-800 border-rose-200",
  ALTA: "bg-orange-100 text-orange-800 border-orange-200",
  MEDIA: "bg-amber-100 text-amber-800 border-amber-200",
  BAJA: "bg-slate-100 text-slate-700 border-slate-200",
};

const STATUS_STYLE: Record<string, string> = {
  ABIERTO: "bg-sky-100 text-sky-800",
  EN_PROGRESO: "bg-indigo-100 text-indigo-800",
  ESPERANDO_CLIENTE: "bg-amber-100 text-amber-800",
  RESUELTO: "bg-emerald-100 text-emerald-800",
  CERRADO: "bg-slate-100 text-slate-700",
};

function getSlaLabel(ticket: TicketItem) {
  if (ticket.status === "RESUELTO" || ticket.status === "CERRADO") {
    return { text: "Cumplido", overdue: false };
  }
  if (!ticket.slaDueAt) return { text: `${ticket.slaHours}h`, overdue: false };
  const diffMs = new Date(ticket.slaDueAt).getTime() - Date.now();
  const diffHrs = Math.round(diffMs / (1000 * 60 * 60));
  if (diffMs < 0) {
    return { text: `Vencido hace ${Math.abs(diffHrs)}h`, overdue: true };
  }
  return { text: `Vence en ${diffHrs}h`, overdue: false };
}

export default function SoportePage() {
  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [accounts, setAccounts] = useState<SimpleOption[]>([]);
  const [clients, setClients] = useState<SimpleOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    subject: "",
    description: "",
    priority: "MEDIA",
    category: "Soporte General",
    channel: "WHATSAPP",
    assignedTo: "Asesor",
    accountId: "",
    clientId: "",
  });

  const load = async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    if (priorityFilter !== "ALL") params.set("priority", priorityFilter);

    const [tRes, aRes, cRes] = await Promise.all([
      fetch(`/api/tickets?${params.toString()}`),
      fetch("/api/accounts"),
      fetch("/api/clients"),
    ]);
    const [tData, aData, cData] = await Promise.all([tRes.json(), aRes.json(), cRes.json()]);
    setTickets(tData.tickets || []);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, priorityFilter]);

  const createTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setModalOpen(false);
      setForm({
        subject: "",
        description: "",
        priority: "MEDIA",
        category: "Soporte General",
        channel: "WHATSAPP",
        assignedTo: "Asesor",
        accountId: "",
        clientId: "",
      });
      load();
    }
  };

  const updateTicket = async (id: string, patch: Record<string, unknown>) => {
    await fetch(`/api/tickets/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    load();
  };

  const deleteTicket = async (id: string) => {
    if (!confirm("¿Eliminar este ticket de soporte?")) return;
    await fetch(`/api/tickets/${id}`, { method: "DELETE" });
    load();
  };

  const openCount = tickets.filter((t) => t.status !== "RESUELTO" && t.status !== "CERRADO").length;
  const escalatedCount = tickets.filter((t) => t.escalated && t.status !== "RESUELTO" && t.status !== "CERRADO").length;
  const overdueCount = tickets.filter((t) => getSlaLabel(t).overdue).length;
  const resolvedCount = tickets.filter((t) => t.status === "RESUELTO" || t.status === "CERRADO").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <LifeBuoy className="w-6 h-6 text-[#0070C0]" />
            Mesa de Ayuda y Tickets (SLA)
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Gestión de soporte postventa, prioridades, tiempos SLA automáticos y escalación de casos críticos.
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="btn-brand inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold shadow-2xs"
        >
          <Plus className="w-4 h-4" />
          Nuevo Ticket
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="saas-kpi p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.06em]">Tickets Abiertos</div>
          <div className="font-display text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">{openCount}</div>
        </div>
        <div className="saas-kpi p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.06em]">SLA Vencido</div>
          <div className="font-display text-2xl font-bold text-rose-600 mt-1.5 tabular-nums">{overdueCount}</div>
        </div>
        <div className="saas-kpi p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.06em]">Escalados</div>
          <div className="font-display text-2xl font-bold text-amber-600 mt-1.5 tabular-nums">{escalatedCount}</div>
        </div>
        <div className="saas-kpi p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.06em]">Resueltos</div>
          <div className="font-display text-2xl font-bold text-emerald-600 mt-1.5 tabular-nums">{resolvedCount}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="saas-card p-3.5 flex flex-wrap gap-2.5 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load()}
            placeholder="Buscar asunto, categoría o responsable..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs font-medium border border-slate-200 rounded-xl bg-white"
        >
          <option value="ALL">Todos los estados</option>
          <option value="ABIERTO">Abierto</option>
          <option value="EN_PROGRESO">En Progreso</option>
          <option value="ESPERANDO_CLIENTE">Esperando Cliente</option>
          <option value="RESUELTO">Resuelto</option>
          <option value="CERRADO">Cerrado</option>
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="px-3 py-2 text-xs font-medium border border-slate-200 rounded-xl bg-white"
        >
          <option value="ALL">Todas las prioridades</option>
          <option value="URGENTE">Urgente (SLA 4h)</option>
          <option value="ALTA">Alta (SLA 8h)</option>
          <option value="MEDIA">Media (SLA 24h)</option>
          <option value="BAJA">Baja (SLA 48h)</option>
        </select>
        <button
          onClick={load}
          className="px-4 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition"
        >
          Buscar
        </button>
      </div>

      {/* Tickets Table */}
      <div className="saas-card overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Cargando tickets...</div>
        ) : tickets.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 text-emerald-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">No hay tickets de soporte</p>
            <p className="text-xs text-slate-500">Crea un nuevo ticket para gestionar casos postventa con control de SLA.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-[0.05em] text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Ticket</th>
                  <th className="px-4 py-3 font-semibold">Cliente / Cuenta</th>
                  <th className="px-4 py-3 font-semibold">Prioridad</th>
                  <th className="px-4 py-3 font-semibold">SLA</th>
                  <th className="px-4 py-3 font-semibold">Estado</th>
                  <th className="px-4 py-3 font-semibold">Responsable</th>
                  <th className="px-4 py-3 font-semibold text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tickets.map((t) => {
                  const sla = getSlaLabel(t);
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                          <span className="text-xs text-slate-400">#{t.number}</span>
                          {t.subject}
                          {t.escalated && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-bold">
                              ESCALADO
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {t.category} · {t.channel} · {formatDateCR(t.createdAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div className="font-medium text-slate-800">{t.account?.name || "—"}</div>
                        <div>{t.client?.contactName || t.client?.company || ""}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2 py-0.5 text-xs font-semibold rounded-full border ${
                            PRIORITY_STYLE[t.priority] || "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {t.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            sla.overdue ? "text-rose-600" : "text-slate-600"
                          }`}
                        >
                          {sla.overdue ? <AlertTriangle className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                          {sla.text}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={t.status}
                          onChange={(e) => updateTicket(t.id, { status: e.target.value })}
                          className={`px-2 py-1 text-xs font-semibold rounded-lg border-0 ${
                            STATUS_STYLE[t.status] || "bg-slate-100 text-slate-700"
                          }`}
                        >
                          <option value="ABIERTO">Abierto</option>
                          <option value="EN_PROGRESO">En Progreso</option>
                          <option value="ESPERANDO_CLIENTE">Esperando Cliente</option>
                          <option value="RESUELTO">Resuelto</option>
                          <option value="CERRADO">Cerrado</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{t.assignedTo}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => updateTicket(t.id, { escalated: !t.escalated })}
                            title={t.escalated ? "Quitar escalación" : "Escalar ticket"}
                            className={`p-1.5 rounded-lg ${
                              t.escalated ? "text-rose-600 bg-rose-50" : "text-slate-400 hover:bg-slate-100"
                            }`}
                          >
                            <ArrowUpCircle className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => deleteTicket(t.id)}
                            title="Eliminar"
                            className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Ticket Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">Nuevo Ticket de Soporte</h2>
              <button onClick={() => setModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={createTicket} className="space-y-3.5 mt-4 text-sm">
              <div>
                <label className="text-xs font-semibold text-slate-600">Asunto *</label>
                <input
                  required
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  placeholder="Ej. Ajuste de tallas en pedido #1042"
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Prioridad (SLA automático)</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="BAJA">Baja (48h)</option>
                    <option value="MEDIA">Media (24h)</option>
                    <option value="ALTA">Alta (8h)</option>
                    <option value="URGENTE">Urgente (4h · Escala)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Categoría</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="Soporte General">Soporte General</option>
                    <option value="Garantía / Reclamo">Garantía / Reclamo</option>
                    <option value="Facturación / Pagos">Facturación / Pagos</option>
                    <option value="Entregas / Logística">Entregas / Logística</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Cuenta</label>
                  <select
                    value={form.accountId}
                    onChange={(e) => setForm({ ...form, accountId: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="">Sin cuenta</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Contacto</label>
                  <select
                    value={form.clientId}
                    onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="">Sin contacto</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Canal</label>
                  <select
                    value={form.channel}
                    onChange={(e) => setForm({ ...form, channel: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="WHATSAPP">WhatsApp</option>
                    <option value="CORREO">Correo</option>
                    <option value="TELEFONO">Teléfono</option>
                    <option value="WEB">Web</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Asignado a</label>
                  <input
                    value={form.assignedTo}
                    onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Descripción</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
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
                  Crear Ticket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
