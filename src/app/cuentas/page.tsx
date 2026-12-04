"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Plus,
  Search,
  Users,
  Briefcase,
  LifeBuoy,
  Globe,
  Phone,
  Mail,
  MapPin,
  Edit3,
  Trash2,
  X,
  ArrowUpRight,
} from "lucide-react";
import { formatMoney } from "@/lib/format";

interface AccountRow {
  id: string;
  name: string;
  industry: string;
  segment: string;
  accountType: string;
  website: string;
  phone: string;
  email: string;
  city: string;
  country: string;
  annualRevenue: number;
  employees: number;
  owner: string;
  notes: string;
  customFieldsJson: string;
  openDealsValue: number;
  wonDealsValue: number;
  _count: { contacts: number; deals: number; tickets: number };
}

interface AccountDetail extends AccountRow {
  contacts: Array<{
    id: string;
    contactName: string;
    company: string;
    email: string;
    phone: string;
    jobTitle: string;
    recordType: string;
    preferredChannel: string;
    stage: string;
  }>;
  deals: Array<{
    id: string;
    title: string;
    amount: number;
    currency: string;
    stage: string;
    probability: number;
    owner: string;
  }>;
  tickets: Array<{
    id: string;
    number: number;
    subject: string;
    status: string;
    priority: string;
    createdAt: string;
  }>;
}

interface CustomFieldDef {
  id: string;
  key: string;
  label: string;
  fieldType: string;
  optionsJson: string;
  required: boolean;
}

const EMPTY_FORM = {
  name: "",
  industry: "",
  segment: "B2B",
  accountType: "CLIENTE",
  website: "",
  phone: "",
  email: "",
  city: "",
  country: "Costa Rica",
  annualRevenue: 0,
  employees: 0,
  owner: "Asesor",
  notes: "",
};

const SEGMENT_BADGE: Record<string, string> = {
  B2B: "bg-indigo-50 text-indigo-700 border-indigo-200",
  B2C: "bg-emerald-50 text-emerald-700 border-emerald-200",
  PYME: "bg-sky-50 text-sky-700 border-sky-200",
  EMPRESA: "bg-amber-50 text-amber-800 border-amber-200",
};

export default function CuentasPage() {
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [customFields, setCustomFields] = useState<CustomFieldDef[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [segmentFilter, setSegmentFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [detail, setDetail] = useState<AccountDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (segmentFilter !== "ALL") params.set("segment", segmentFilter);
    if (typeFilter !== "ALL") params.set("accountType", typeFilter);

    const [accRes, cfRes] = await Promise.all([
      fetch(`/api/accounts?${params.toString()}`),
      fetch("/api/crm/custom-fields?entityType=ACCOUNT"),
    ]);
    const [accData, cfData] = await Promise.all([accRes.json(), cfRes.json()]);
    setAccounts(accData.accounts || []);
    setCustomFields(cfData.fields || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [segmentFilter, typeFilter]);

  const openNew = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setCustomValues({});
    setErrorMsg("");
    setModalOpen(true);
  };

  const openEdit = (acc: AccountRow) => {
    setEditingId(acc.id);
    setForm({
      name: acc.name,
      industry: acc.industry,
      segment: acc.segment,
      accountType: acc.accountType,
      website: acc.website,
      phone: acc.phone,
      email: acc.email,
      city: acc.city,
      country: acc.country,
      annualRevenue: acc.annualRevenue,
      employees: acc.employees,
      owner: acc.owner,
      notes: acc.notes,
    });
    try {
      setCustomValues(JSON.parse(acc.customFieldsJson || "{}"));
    } catch {
      setCustomValues({});
    }
    setErrorMsg("");
    setModalOpen(true);
  };

  const openDetail = async (id: string) => {
    setDetailLoading(true);
    const res = await fetch(`/api/accounts/${id}`);
    const data = await res.json();
    if (data.account) setDetail(data.account);
    setDetailLoading(false);
  };

  const saveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg("");
    try {
      const url = editingId ? `/api/accounts/${editingId}` : "/api/accounts";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, customFields: customValues }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Error guardando cuenta.");
        setSaving(false);
        return;
      }
      setModalOpen(false);
      await load();
      if (detail && editingId === detail.id) {
        await openDetail(editingId);
      }
    } catch {
      setErrorMsg("Error de red al guardar la cuenta.");
    }
    setSaving(false);
  };

  const deleteAccount = async (id: string) => {
    if (!confirm("¿Eliminar esta cuenta? Sus contactos y acuerdos quedarán sin cuenta asociada.")) return;
    await fetch(`/api/accounts/${id}`, { method: "DELETE" });
    if (detail?.id === id) setDetail(null);
    load();
  };

  const totalOpenPipeline = accounts.reduce((s, a) => s + (a.openDealsValue || 0), 0);
  const totalWon = accounts.reduce((s, a) => s + (a.wonDealsValue || 0), 0);
  const totalContacts = accounts.reduce((s, a) => s + (a._count?.contacts || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <Building2 className="w-6 h-6 text-[#0070C0]" />
            Cuentas y Empresas (Vista 360°)
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Centraliza empresas B2B, B2C y pymes con múltiples contactos, acuerdos y tickets de soporte vinculados.
          </p>
        </div>
        <button
          onClick={openNew}
          className="btn-brand inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold shadow-2xs"
        >
          <Plus className="w-4 h-4" />
          Nueva Cuenta
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="saas-kpi p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.06em]">Total Cuentas</div>
          <div className="font-display text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">{accounts.length}</div>
        </div>
        <div className="saas-kpi p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.06em]">Contactos Vinculados</div>
          <div className="font-display text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">{totalContacts}</div>
        </div>
        <div className="saas-kpi p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.06em]">Pipeline Abierto</div>
          <div className="font-display text-2xl font-bold text-[#0070C0] mt-1.5 tabular-nums">{formatMoney(totalOpenPipeline)}</div>
        </div>
        <div className="saas-kpi p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.06em]">Ingresos Ganados</div>
          <div className="font-display text-2xl font-bold text-emerald-600 mt-1.5 tabular-nums">{formatMoney(totalWon)}</div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="saas-card p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load()}
            placeholder="Buscar empresa, industria, ciudad o correo..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <select
          value={segmentFilter}
          onChange={(e) => setSegmentFilter(e.target.value)}
          className="px-3 py-2 text-xs font-medium border border-slate-200 rounded-xl bg-white"
        >
          <option value="ALL">Todos los segmentos</option>
          <option value="B2B">B2B</option>
          <option value="B2C">B2C</option>
          <option value="PYME">Pyme</option>
          <option value="EMPRESA">Gran Empresa</option>
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 text-xs font-medium border border-slate-200 rounded-xl bg-white"
        >
          <option value="ALL">Todos los tipos</option>
          <option value="CLIENTE">Cliente</option>
          <option value="PROSPECTO">Prospecto</option>
          <option value="SOCIO">Socio</option>
          <option value="PROVEEDOR">Proveedor</option>
        </select>
        <button
          onClick={load}
          className="px-4 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition"
        >
          Buscar
        </button>
      </div>

      {/* Accounts Table */}
      <div className="saas-card overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Cargando cuentas...</div>
        ) : accounts.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Building2 className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">Aún no hay cuentas registradas</p>
            <p className="text-xs text-slate-500">
              Crea tu primera empresa o convierte un Lead desde Contactos para ver aquí su ficha 360°.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-[0.05em] text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Empresa</th>
                  <th className="px-4 py-3 font-semibold">Segmento / Tipo</th>
                  <th className="px-4 py-3 font-semibold">Industria</th>
                  <th className="px-4 py-3 font-semibold text-center">Relaciones</th>
                  <th className="px-4 py-3 font-semibold text-right">Pipeline / Ganado</th>
                  <th className="px-4 py-3 font-semibold">Responsable</th>
                  <th className="px-4 py-3 font-semibold text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-4 py-3">
                      <button
                        onClick={() => openDetail(acc.id)}
                        className="font-semibold text-slate-900 hover:text-[#0070C0] text-left flex items-center gap-1.5"
                      >
                        {acc.name}
                        <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
                      </button>
                      <div className="text-xs text-slate-500 flex items-center gap-3 mt-0.5">
                        {acc.city && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {acc.city}
                          </span>
                        )}
                        {acc.email && <span>{acc.email}</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 text-xs font-semibold rounded-full border ${
                          SEGMENT_BADGE[acc.segment] || "bg-slate-100 text-slate-700 border-slate-200"
                        }`}
                      >
                        {acc.segment}
                      </span>
                      <div className="text-xs text-slate-500 mt-1">{acc.accountType}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{acc.industry || "—"}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-2 text-xs">
                        <span
                          title="Contactos"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium"
                        >
                          <Users className="w-3.5 h-3.5" /> {acc._count.contacts}
                        </span>
                        <span
                          title="Acuerdos"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-50 text-sky-700 font-medium"
                        >
                          <Briefcase className="w-3.5 h-3.5" /> {acc._count.deals}
                        </span>
                        <span
                          title="Tickets"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 text-amber-700 font-medium"
                        >
                          <LifeBuoy className="w-3.5 h-3.5" /> {acc._count.tickets}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="font-semibold text-slate-900">{formatMoney(acc.openDealsValue)}</div>
                      {acc.wonDealsValue > 0 && (
                        <div className="text-xs text-emerald-600 font-medium">
                          Ganado: {formatMoney(acc.wonDealsValue)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{acc.owner}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEdit(acc)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                          title="Editar"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => deleteAccount(acc.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          title="Eliminar"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Account 360° Drawer */}
      {(detail || detailLoading) && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex justify-end">
          <div className="w-full max-w-2xl bg-white h-full overflow-y-auto shadow-2xl p-6 space-y-6">
            {detailLoading || !detail ? (
              <div className="p-8 text-center text-sm text-slate-500">Cargando vista 360°...</div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-xl font-bold text-slate-900">{detail.name}</h2>
                      <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-indigo-50 text-indigo-700">
                        {detail.segment}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {detail.industry || "Sin industria"} · {detail.accountType} · Responsable: {detail.owner}
                    </p>
                  </div>
                  <button
                    onClick={() => setDetail(null)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  {detail.phone && (
                    <div className="p-3 rounded-xl bg-slate-50 flex items-center gap-2">
                      <Phone className="w-4 h-4 text-slate-400" />
                      <span>{detail.phone}</span>
                    </div>
                  )}
                  {detail.email && (
                    <div className="p-3 rounded-xl bg-slate-50 flex items-center gap-2">
                      <Mail className="w-4 h-4 text-slate-400" />
                      <span className="truncate">{detail.email}</span>
                    </div>
                  )}
                  {detail.website && (
                    <div className="p-3 rounded-xl bg-slate-50 flex items-center gap-2">
                      <Globe className="w-4 h-4 text-slate-400" />
                      <span className="truncate">{detail.website}</span>
                    </div>
                  )}
                </div>

                {/* Associated Contacts */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Users className="w-4 h-4 text-[#0070C0]" />
                      Contactos ({detail.contacts.length})
                    </h3>
                    <Link href="/clientes" className="text-xs text-[#0070C0] font-semibold hover:underline">
                      Ir a Contactos
                    </Link>
                  </div>
                  {detail.contacts.length === 0 ? (
                    <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl">
                      No hay contactos vinculados todavía.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {detail.contacts.map((c) => (
                        <div
                          key={c.id}
                          className="p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="font-semibold text-slate-900">
                              {c.contactName || c.company}{" "}
                              {c.jobTitle && <span className="text-slate-500 font-normal">· {c.jobTitle}</span>}
                            </div>
                            <div className="text-slate-500 mt-0.5">
                              {c.email || "Sin correo"} · {c.phone || "Sin teléfono"}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">
                            {c.preferredChannel || "WHATSAPP"}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Associated Deals */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Briefcase className="w-4 h-4 text-[#0070C0]" />
                      Acuerdos / Oportunidades ({detail.deals.length})
                    </h3>
                    <Link href="/negocios" className="text-xs text-[#0070C0] font-semibold hover:underline">
                      Ver Pipeline de Acuerdos
                    </Link>
                  </div>
                  {detail.deals.length === 0 ? (
                    <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl">
                      Sin acuerdos asociados aún.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {detail.deals.map((d) => (
                        <div
                          key={d.id}
                          className="p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="font-semibold text-slate-900">{d.title}</div>
                            <div className="text-slate-500">
                              Etapa: {d.stage} ({d.probability}%) · {d.owner}
                            </div>
                          </div>
                          <div className="font-bold text-slate-900">{formatMoney(d.amount, d.currency)}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Associated Support Tickets */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <LifeBuoy className="w-4 h-4 text-amber-600" />
                      Tickets de Soporte ({detail.tickets.length})
                    </h3>
                    <Link href="/soporte" className="text-xs text-[#0070C0] font-semibold hover:underline">
                      Ir a Soporte
                    </Link>
                  </div>
                  {detail.tickets.length === 0 ? (
                    <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl">
                      Sin tickets abiertos o históricos.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {detail.tickets.map((t) => (
                        <div
                          key={t.id}
                          className="p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="font-semibold text-slate-900">
                              #{t.number} · {t.subject}
                            </div>
                            <div className="text-slate-500">Prioridad: {t.priority}</div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-medium">
                            {t.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">
                {editingId ? "Editar Cuenta" : "Nueva Cuenta / Empresa"}
              </h2>
              <button onClick={() => setModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={saveAccount} className="space-y-4 mt-4 text-sm">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium">{errorMsg}</div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-600">Nombre de la Empresa *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                    placeholder="Ej. Soluciones Nube Andina S.A."
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Segmento</label>
                  <select
                    value={form.segment}
                    onChange={(e) => setForm({ ...form, segment: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="B2B">B2B</option>
                    <option value="B2C">B2C</option>
                    <option value="PYME">Pyme</option>
                    <option value="EMPRESA">Gran Empresa</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Tipo de Cuenta</label>
                  <select
                    value={form.accountType}
                    onChange={(e) => setForm({ ...form, accountType: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="CLIENTE">Cliente</option>
                    <option value="PROSPECTO">Prospecto</option>
                    <option value="SOCIO">Socio</option>
                    <option value="PROVEEDOR">Proveedor</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Industria</label>
                  <input
                    value={form.industry}
                    onChange={(e) => setForm({ ...form, industry: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                    placeholder="Tecnología, Salud, Retail..."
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
                <div>
                  <label className="text-xs font-semibold text-slate-600">Teléfono</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Correo</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Ciudad</label>
                  <input
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Sitio Web</label>
                  <input
                    value={form.website}
                    onChange={(e) => setForm({ ...form, website: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                    placeholder="https://..."
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Ingresos Anuales Estimados</label>
                  <input
                    type="number"
                    value={form.annualRevenue}
                    onChange={(e) => setForm({ ...form, annualRevenue: Number(e.target.value) })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Empleados</label>
                  <input
                    type="number"
                    value={form.employees}
                    onChange={(e) => setForm({ ...form, employees: Number(e.target.value) })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              {/* Dynamic Custom Fields */}
              {customFields.length > 0 && (
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <div className="text-xs font-bold text-slate-700 uppercase">Campos Personalizados</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {customFields.map((cf) => {
                      let opts: string[] = [];
                      try {
                        opts = JSON.parse(cf.optionsJson || "[]");
                      } catch {
                        opts = [];
                      }
                      return (
                        <div key={cf.id}>
                          <label className="text-xs font-semibold text-slate-600">
                            {cf.label} {cf.required && "*"}
                          </label>
                          {cf.fieldType === "SELECT" ? (
                            <select
                              required={cf.required}
                              value={customValues[cf.key] || ""}
                              onChange={(e) => setCustomValues({ ...customValues, [cf.key]: e.target.value })}
                              className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl bg-white"
                            >
                              <option value="">Seleccionar...</option>
                              {opts.map((o) => (
                                <option key={o} value={o}>
                                  {o}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type={cf.fieldType === "NUMBER" ? "number" : cf.fieldType === "DATE" ? "date" : "text"}
                              required={cf.required}
                              value={customValues[cf.key] || ""}
                              onChange={(e) => setCustomValues({ ...customValues, [cf.key]: e.target.value })}
                              className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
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
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-[#0070C0] hover:bg-[#005a9c] text-white font-semibold disabled:opacity-50"
                >
                  {saving ? "Guardando..." : "Guardar Cuenta"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
