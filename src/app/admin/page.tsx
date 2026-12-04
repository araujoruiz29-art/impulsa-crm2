"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import {
  ShieldCheck,
  Building2,
  Users,
  Plus,
  RefreshCw,
  Power,
  KeyRound,
  LogOut,
  Crown,
  Trash2,
  Lock,
  UserCheck,
  SlidersHorizontal,
  Check,
  RotateCcw,
  Cloud,
  Download,
  Database,
} from "lucide-react";
import { CRM_MODULES, PLAN_PRESETS, type ModuleKey, type PlanCode } from "@/lib/plans";

interface AdminCompanyRow {
  id: string;
  brandName: string;
  companyName: string;
  email: string;
  phone: string;
  active: boolean;
  plan: PlanCode;
  trialEndsAt?: string | null;
  trialDaysLeft?: number | null;
  enabledModules?: ModuleKey[];
  hasCustomModules?: boolean;
  suspendedReason: string;
  createdAt: string;
  ownerEmail: string;
  ownerName: string;
  ownerUserId: string;
  stats: {
    clientsCount: number;
    conversationsCount: number;
    quotesCount: number;
    agentsCount: number;
  };
  connections: {
    whatsapp: boolean;
    social: boolean;
    email: boolean;
    ai: boolean;
  };
}

interface PlatformAdminRow {
  id: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
  createdAt: string;
}

interface CloudSnapshotRow {
  id: string;
  workspaceId: string;
  label: string;
  trigger: string;
  createdBy: string;
  sizeKb: number;
  counts: Record<string, number>;
  createdAt: string;
}

export default function PlatformAdminConsolePage() {
  const [tab, setTab] = useState<"companies" | "admins" | "backups">("companies");
  const [companies, setCompanies] = useState<AdminCompanyRow[]>([]);
  const [admins, setAdmins] = useState<PlatformAdminRow[]>([]);
  const [snapshots, setSnapshots] = useState<CloudSnapshotRow[]>([]);
  const [backupTargetWs, setBackupTargetWs] = useState("ALL");
  const [backupLabel, setBackupLabel] = useState("");
  const [backupEmailCopy, setBackupEmailCopy] = useState("");
  const [currentEmail, setCurrentEmail] = useState("");
  const [currentRole, setCurrentRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPlanMatrix, setShowPlanMatrix] = useState(true);
  const [expandedModulesId, setExpandedModulesId] = useState<string | null>(null);

  const [newCompany, setNewCompany] = useState({
    brandName: "",
    ownerName: "",
    ownerEmail: "",
    ownerPassword: "",
    plan: "PRUEBA",
    defaultCurrency: "CRC",
    hotelMode: false,
    enableAllModules: false,
  });

  const [lastCreatedCreds, setLastCreatedCreds] = useState<{
    brandName: string;
    ownerName: string;
    ownerEmail: string;
    ownerPassword: string;
    workspaceId: string;
    hotelMode: boolean;
  } | null>(null);

  const [newAdmin, setNewAdmin] = useState({
    name: "",
    email: "",
    password: "",
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [cRes, uRes, bRes] = await Promise.all([
        fetch("/api/admin/companies"),
        fetch("/api/admin/users"),
        fetch("/api/admin/backups"),
      ]);
      if (cRes.status === 401 || cRes.status === 403) {
        window.location.href = "/login";
        return;
      }
      if (cRes.ok) {
        const cd = await cRes.json();
        setCompanies(cd.companies || []);
      }
      if (uRes.ok) {
        const ud = await uRes.json();
        setAdmins(ud.admins || []);
        setCurrentEmail(ud.currentEmail || "");
        setCurrentRole(ud.currentRole || "");
      }
      if (bRes.ok) {
        const bd = await bRes.json();
        setSnapshots(bd.snapshots || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg("");
    try {
      const res = await fetch("/api/admin/companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newCompany),
      });
      const d = await res.json();
      if (!res.ok) {
        setStatusMsg(`❌ ${d.error || "No se pudo crear la empresa."}`);
      } else {
        setStatusMsg(d.message || "✅ Empresa creada.");
        setLastCreatedCreds({
          brandName: newCompany.brandName,
          ownerName: newCompany.ownerName,
          ownerEmail: newCompany.ownerEmail,
          ownerPassword: newCompany.ownerPassword,
          workspaceId: d.company?.id || "",
          hotelMode: newCompany.hotelMode,
        });
        setNewCompany({
          brandName: "",
          ownerName: "",
          ownerEmail: "",
          ownerPassword: "",
          plan: "PRO",
          defaultCurrency: "CRC",
          hotelMode: false,
          enableAllModules: false,
        });
        loadAll();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg("");
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newAdmin),
      });
      const d = await res.json();
      if (!res.ok) {
        setStatusMsg(`❌ ${d.error || "No se pudo crear el administrador."}`);
      } else {
        setStatusMsg(d.message || "✅ Administrador SaaS creado.");
        setNewAdmin({ name: "", email: "", password: "" });
        loadAll();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    try {
      localStorage.removeItem("impulsa_login_brand");
    } catch {
      // ignore storage errors
    }
    window.location.href = "/login";
  };

  const handleSaveCloudBackup = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setBusy(true);
    setStatusMsg("");
    try {
      const res = await fetch("/api/admin/backups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_cloud_snapshot",
          workspaceId: backupTargetWs,
          label: backupLabel.trim() || undefined,
          alsoEmail: Boolean(backupEmailCopy.trim()),
          toEmail: backupEmailCopy.trim() || undefined,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setStatusMsg(`❌ ${d.error || "No se pudo guardar el respaldo en la nube."}`);
      } else {
        setStatusMsg(d.message || "☁️ Respaldo guardado en la nube.");
        setBackupLabel("");
        loadAll();
      }
    } finally {
      setBusy(false);
    }
  };

  const toggleCompanyModule = async (company: AdminCompanyRow, modKey: ModuleKey) => {
    const current = company.enabledModules || PLAN_PRESETS[company.plan]?.modules || [];
    const exists = current.includes(modKey);
    const next = exists ? current.filter((k) => k !== modKey) : [...current, modKey];

    // Optimistic UI update
    setCompanies((prev) =>
      prev.map((row) =>
        row.id === company.id ? { ...row, enabledModules: next, hasCustomModules: true } : row
      )
    );
    const res = await fetch("/api/admin/companies", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: company.id, enabledModules: next }),
    });
    if (res.ok) {
      const modLabel = CRM_MODULES.find((m) => m.key === modKey)?.shortLabel || modKey;
      setStatusMsg(
        exists
          ? `🔒 Módulo «${modLabel}» apagado para "${company.brandName}".`
          : `✅ Módulo «${modLabel}» encendido para "${company.brandName}".`
      );
    } else {
      loadAll();
    }
  };

  const resetCompanyModules = async (company: AdminCompanyRow) => {
    const res = await fetch("/api/admin/companies", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: company.id, resetModulesToPlan: true }),
    });
    if (res.ok) {
      setStatusMsg(`🔄 Módulos de "${company.brandName}" restaurados al preset de ${PLAN_PRESETS[company.plan].name}.`);
      loadAll();
    }
  };

  const activeCount = companies.filter((c) => c.active).length;
  const suspendedCount = companies.length - activeCount;
  const trialCount = companies.filter((c) => c.plan === "PRUEBA").length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Admin Header */}
      <header className="bg-[#140A33] text-white border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Image
              src="/brand/impulsa-symbol.svg"
              alt="impulsa CRM"
              width={36}
              height={36}
              priority
              className="w-9 h-9 object-contain"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-lg tracking-tight">impulsa CRM</span>
                <span className="px-2 py-0.5 rounded-full bg-amber-400 text-[#140A33] text-[10px] font-black uppercase">
                  Consola SaaS
                </span>
              </div>
              <div className="text-[11px] text-indigo-200 flex items-center gap-1.5">
                <Lock className="w-3 h-3 text-emerald-400" />
                Modo Privacidad Cero Acceso · Sin acceso a chats, contactos ni proformas de empresas
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            <div className="hidden sm:block text-right">
              <div className="font-bold text-white">{currentEmail || "Administrador SaaS"}</div>
              <div className="text-[10px] text-emerald-300 font-semibold">
                {currentRole === "PLATFORM_ADMIN" ? "🛡️ PLATFORM_ADMIN (Aislado)" : "👑 SUPERADMIN"}
              </div>
            </div>
            <button
              type="button"
              onClick={loadAll}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
              title="Actualizar"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 text-rose-100 font-bold"
            >
              <LogOut className="w-3.5 h-3.5" /> Salir
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {/* Privacy Guarantee Banner */}
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-extrabold text-emerald-950">
                Administración SaaS 100% independiente de cualquier empresa cliente
              </div>
              <p className="text-emerald-900/80 mt-0.5">
                Los usuarios <strong>Administrador SaaS</strong> solo pueden gestionar empresas, planes, contraseñas y suscripciones. El sistema bloquea por código cualquier lectura de conversaciones, contactos, cotizaciones o tokens privados de los clientes.
              </p>
            </div>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[11px] font-bold text-slate-500 uppercase">Empresas Registradas</div>
            <div className="text-2xl font-black text-[#140A33] mt-1">{companies.length}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[11px] font-bold text-emerald-600 uppercase">Activas</div>
            <div className="text-2xl font-black text-emerald-700 mt-1">{activeCount}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[11px] font-bold text-rose-600 uppercase">Suspendidas</div>
            <div className="text-2xl font-black text-rose-700 mt-1">{suspendedCount}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[11px] font-bold text-amber-600 uppercase">En Modo Prueba</div>
            <div className="text-2xl font-black text-amber-700 mt-1">{trialCount}</div>
          </div>
        </div>

        {statusMsg && (
          <div
            className={`p-3.5 rounded-2xl text-xs font-bold border ${
              statusMsg.startsWith("❌")
                ? "bg-rose-50 border-rose-200 text-rose-800"
                : "bg-emerald-50 border-emerald-200 text-emerald-900"
            }`}
          >
            {statusMsg}
          </div>
        )}

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("companies")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold transition ${
              tab === "companies"
                ? "bg-[#140A33] text-white shadow-sm"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Building2 className="w-4 h-4" /> Empresas Clientes ({companies.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("admins")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold transition ${
              tab === "admins"
                ? "bg-[#140A33] text-white shadow-sm"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Users className="w-4 h-4" /> Administradores SaaS ({admins.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("backups")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold transition ${
              tab === "backups"
                ? "bg-[#140A33] text-white shadow-sm"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Cloud className="w-4 h-4" /> Respaldos en la Nube ({snapshots.length})
          </button>
        </div>

        {/* TAB 1: COMPANIES MANAGEMENT */}
        {tab === "companies" && (
          <div className="space-y-5">
            {/* Visual Plan Comparison Matrix */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden text-xs">
              <button
                type="button"
                onClick={() => setShowPlanMatrix(!showPlanMatrix)}
                className="w-full px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 text-left hover:bg-slate-100/70 transition"
              >
                <span className="font-extrabold text-[#140A33] text-sm flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[#0070C0]" />
                  Diferencias de Acceso por Plan (Prueba · Básico · Pro · Enterprise)
                </span>
                <span className="text-[11px] font-bold text-[#0070C0]">
                  {showPlanMatrix ? "Ocultar tabla" : "Ver tabla de módulos"}
                </span>
              </button>

              {showPlanMatrix && (
                <div className="p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {(["PRUEBA", "BASICO", "PRO", "ENTERPRISE"] as PlanCode[]).map((code) => {
                      const p = PLAN_PRESETS[code];
                      return (
                        <div
                          key={code}
                          className={`p-3 rounded-xl border ${
                            code === "PRUEBA"
                              ? "bg-amber-50/70 border-amber-200"
                              : code === "BASICO"
                              ? "bg-slate-50 border-slate-200"
                              : code === "PRO"
                              ? "bg-sky-50/60 border-sky-200"
                              : "bg-indigo-50/70 border-indigo-200"
                          }`}
                        >
                          <div className="font-black text-slate-900 text-xs">{p.badge}</div>
                          <div className="text-[11px] font-bold text-[#0070C0] mt-0.5">
                            {p.modules.length} / {CRM_MODULES.filter((m) => !m.isVertical).length} módulos base
                          </div>
                          <p className="text-[11px] text-slate-600 mt-1 leading-snug">{p.summary}</p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-[11px]">
                      <thead className="bg-slate-100 text-slate-600 font-extrabold">
                        <tr>
                          <th className="py-2 px-3 text-left">Módulo</th>
                          <th className="py-2 px-2 text-center">🧪 Prueba</th>
                          <th className="py-2 px-2 text-center">📦 Básico</th>
                          <th className="py-2 px-2 text-center">⚡ Pro</th>
                          <th className="py-2 px-2 text-center">👑 Enterprise</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {CRM_MODULES.map((m) => (
                          <tr key={m.key} className="hover:bg-slate-50/70">
                            <td className="py-2 px-3">
                              <div className="font-bold text-slate-800">{m.label}</div>
                              <div className="text-[10px] text-slate-500">{m.description}</div>
                            </td>
                            {(["PRUEBA", "BASICO", "PRO", "ENTERPRISE"] as PlanCode[]).map((code) => {
                              const included = PLAN_PRESETS[code].modules.includes(m.key);
                              return (
                                <td key={code} className="py-2 px-2 text-center">
                                  {m.isVertical ? (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-extrabold text-[10px]">
                                      ON/OFF
                                    </span>
                                  ) : included ? (
                                    <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 font-black">
                                      ✓
                                    </span>
                                  ) : (
                                    <span className="text-slate-300 font-bold">—</span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Create new Client Company form */}
            <form
              onSubmit={handleCreateCompany}
              autoComplete="off"
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs"
            >
              <div className="font-extrabold text-[#140A33] text-sm flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-[#0070C0]" /> Dar de alta nueva empresa cliente (100% aislada)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
                <input
                  required
                  value={newCompany.brandName}
                  onChange={(e) => setNewCompany({ ...newCompany, brandName: e.target.value })}
                  placeholder="Nombre empresa *"
                  className="px-3 py-2 border border-slate-200 rounded-xl"
                />
                <input
                  required
                  value={newCompany.ownerName}
                  onChange={(e) => setNewCompany({ ...newCompany, ownerName: e.target.value })}
                  placeholder="Nombre del dueño *"
                  className="px-3 py-2 border border-slate-200 rounded-xl"
                />
                <input
                  required
                  type="email"
                  name="new_company_owner_email"
                  autoComplete="off"
                  value={newCompany.ownerEmail}
                  onChange={(e) => setNewCompany({ ...newCompany, ownerEmail: e.target.value })}
                  placeholder="Correo dueño *"
                  className="px-3 py-2 border border-slate-200 rounded-xl"
                />
                <input
                  required
                  type="password"
                  name="new_company_owner_password"
                  autoComplete="new-password"
                  minLength={8}
                  value={newCompany.ownerPassword}
                  onChange={(e) => setNewCompany({ ...newCompany, ownerPassword: e.target.value })}
                  placeholder="Clave inicial (8+ chars) *"
                  className="px-3 py-2 border border-slate-200 rounded-xl"
                />
                <select
                  value={newCompany.plan}
                  onChange={(e) => setNewCompany({ ...newCompany, plan: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-xl bg-white font-bold"
                >
                  <option value="PRUEBA">🧪 Modo Prueba (14 días)</option>
                  <option value="BASICO">Plan BÁSICO</option>
                  <option value="PRO">Plan PRO</option>
                  <option value="ENTERPRISE">Plan ENTERPRISE</option>
                </select>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-[#0070C0] hover:bg-[#005a9e] text-white font-extrabold disabled:opacity-50"
                >
                  {busy ? "Creando..." : "+ Crear Empresa"}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950 text-[#FFF6ED] border border-[#C8B595]/40 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={newCompany.hotelMode}
                    onChange={(e) => setNewCompany({ ...newCompany, hotelMode: e.target.checked })}
                    className="accent-indigo-500 rounded"
                  />
                  <span className="font-bold text-[11px]">
                    🏨 Es un Hotel / Alojamiento — activar diseño y módulo <span className="text-[#C8B595]">STAY SUITE CRM-AI</span> desde el inicio (moneda USD)
                  </span>
                </label>
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50 text-emerald-900 border border-emerald-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={newCompany.enableAllModules}
                    onChange={(e) => setNewCompany({ ...newCompany, enableAllModules: e.target.checked })}
                    className="accent-emerald-600 rounded"
                  />
                  <span className="font-bold text-[11px]">
                    ⚡ Activar TODOS los módulos (incl. FE CR 4.4)
                  </span>
                </label>
                <button
                  type="button"
                  disabled={!newCompany.ownerEmail || !newCompany.ownerPassword}
                  onClick={() => {
                    const origin = typeof window !== "undefined" ? window.location.origin : "https://impulsa-crm.com";
                    const lines = [
                      `¡Hola ${newCompany.ownerName || newCompany.brandName || "cliente"}! 👋`,
                      `Ya está lista tu cuenta en *${newCompany.hotelMode ? "StaySuite CRM-AI" : "Impulsa CRM"}* para *${newCompany.brandName || "tu empresa"}*.`,
                      ``,
                      `🔗 *Acceso a la app:* ${origin}/login`,
                      `📧 *Correo:* ${newCompany.ownerEmail}`,
                      `🔑 *Contraseña:* ${newCompany.ownerPassword}`,
                    ];
                    window.open(`https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`, "_blank", "noopener,noreferrer");
                  }}
                  className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] disabled:opacity-40"
                >
                  📲 Compartir por WhatsApp
                </button>
              </div>
            </form>

            {lastCreatedCreds && (
              <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5 text-emerald-950">
                  <div className="font-extrabold">
                    ✅ Accesos listos para {lastCreatedCreds.brandName}
                  </div>
                  <div>
                    🔗 <span className="font-mono">{typeof window !== "undefined" ? window.location.origin : "https://impulsa-crm.com"}/login</span> · 📧 <span className="font-mono font-bold">{lastCreatedCreds.ownerEmail}</span> · 🔑 <span className="font-mono font-bold">{lastCreatedCreds.ownerPassword}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={(() => {
                      const origin = typeof window !== "undefined" ? window.location.origin : "https://impulsa-crm.com";
                      const lines = [
                        `¡Hola ${lastCreatedCreds.ownerName || lastCreatedCreds.brandName}! 👋`,
                        `Ya está lista tu cuenta en *${lastCreatedCreds.hotelMode ? "StaySuite CRM-AI" : "Impulsa CRM"}* para *${lastCreatedCreds.brandName}*.`,
                        ``,
                        `🔗 *Acceso a la app:* ${origin}/login`,
                        `📧 *Correo:* ${lastCreatedCreds.ownerEmail}`,
                        `🔑 *Contraseña:* ${lastCreatedCreds.ownerPassword}`,
                        ...(lastCreatedCreds.hotelMode && lastCreatedCreds.workspaceId
                          ? [`🏨 *Web directa de tu hotel:* ${origin}/hotel/${lastCreatedCreds.workspaceId}`]
                          : []),
                      ];
                      return `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
                    })()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold"
                  >
                    📲 Enviar accesos por WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      const origin = typeof window !== "undefined" ? window.location.origin : "https://impulsa-crm.com";
                      const txt = `Acceso: ${origin}/login\nCorreo: ${lastCreatedCreds.ownerEmail}\nContraseña: ${lastCreatedCreds.ownerPassword}`;
                      navigator.clipboard?.writeText(txt);
                      setStatusMsg("📋 Accesos copiados al portapapeles.");
                    }}
                    className="px-3 py-2 rounded-xl bg-white border border-emerald-300 text-emerald-900 font-bold hover:bg-emerald-100"
                  >
                    📋 Copiar
                  </button>
                  <button
                    type="button"
                    onClick={() => setLastCreatedCreds(null)}
                    className="px-2.5 py-2 rounded-xl text-emerald-800 hover:bg-emerald-100 font-bold"
                  >
                    ✕
                  </button>
                </div>
              </div>
            )}

            {/* Companies list (NO "Entrar al espacio" button -> zero snooping!) */}
            <div className="space-y-3">
              {companies.map((c) => (
                <div
                  key={c.id}
                  className={`p-4 rounded-2xl border space-y-3 ${
                    c.active ? "bg-white border-slate-200" : "bg-rose-50/70 border-rose-200"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold text-slate-900 text-sm">{c.brandName}</span>
                        <span
                          className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                            c.active ? "bg-emerald-100 text-emerald-800" : "bg-rose-600 text-white"
                          }`}
                        >
                          {c.active ? "● ACTIVA" : "⛔ SUSPENDIDA"}
                        </span>
                        <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                          {c.id}
                        </span>
                        {(c.enabledModules || []).includes("hotel_mode") && (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-slate-950 text-[#C8B595] border border-[#C8B595]/50">
                            🏨 STAYSUITE HOTEL
                          </span>
                        )}
                        {(c.enabledModules || []).includes("fe_cr_44") && (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-sky-900 text-sky-100 border border-sky-400/50">
                            🧾 FE CR 4.4
                          </span>
                        )}
                        {c.plan === "PRUEBA" && (
                          <span
                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                              c.trialDaysLeft !== null && c.trialDaysLeft !== undefined && c.trialDaysLeft <= 0
                                ? "bg-rose-100 text-rose-800"
                                : "bg-amber-100 text-amber-900"
                            }`}
                          >
                            {c.trialDaysLeft !== null && c.trialDaysLeft !== undefined
                              ? c.trialDaysLeft <= 0
                                ? "⏰ PRUEBA VENCIDA"
                                : `🧪 PRUEBA · ${c.trialDaysLeft} día(s) restantes`
                              : "🧪 MODO PRUEBA"}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Dueño: <strong>{c.ownerEmail || "Sin dueño propio"}</strong>
                        {c.phone ? ` · Tel: ${c.phone}` : ""}
                      </div>
                      {!c.active && c.suspendedReason && (
                        <div className="text-xs text-rose-700 font-semibold mt-1">
                          Motivo: {c.suspendedReason}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <select
                        value={c.plan}
                        onChange={async (e) => {
                          const plan = e.target.value;
                          let trialDays: number | undefined;
                          if (plan === "PRUEBA") {
                            const rawDays = prompt(`¿Cuántos días de prueba gratuita para "${c.brandName}"?`, "14");
                            if (rawDays === null) return;
                            trialDays = Math.max(1, Math.min(90, Number(rawDays) || 14));
                          }
                          const r = await fetch("/api/admin/companies", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ id: c.id, plan, ...(trialDays ? { trialDays } : {}) }),
                          });
                          if (r.ok) {
                            setStatusMsg(
                              plan === "PRUEBA"
                                ? `🧪 "${c.brandName}" puesto en Modo Prueba por ${trialDays} días.`
                                : `✅ Plan de "${c.brandName}" actualizado a ${plan}.`
                            );
                            loadAll();
                          }
                        }}
                        className="px-2.5 py-1.5 font-bold bg-slate-50 border border-slate-200 rounded-lg"
                      >
                        <option value="PRUEBA">🧪 Modo Prueba</option>
                        <option value="BASICO">Plan BÁSICO</option>
                        <option value="PRO">Plan PRO</option>
                        <option value="ENTERPRISE">Plan ENTERPRISE</option>
                      </select>

                      {c.plan === "PRUEBA" && (
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await fetch("/api/admin/companies", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ id: c.id, extendTrialDays: 7 }),
                            });
                            if (r.ok) {
                              setStatusMsg(`⏳ Se extendió la prueba de "${c.brandName}" por +7 días.`);
                              loadAll();
                            }
                          }}
                          className="px-2.5 py-1.5 font-bold bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 rounded-lg"
                          title="Sumar 7 días extra de prueba gratuita"
                        >
                          +7 días
                        </button>
                      )}

                      {c.ownerUserId === "superadmin" ? (
                        <button
                          type="button"
                          onClick={async () => {
                            const email = prompt(
                              `Asignar un correo dueño propio a "${c.brandName}" (ej. contacto@empresa.com) para desligarlo del SuperAdmin:`
                            );
                            if (!email) return;
                            const name = prompt("Nombre del encargado / dueño:", c.ownerName || c.brandName) || c.brandName;
                            const password = prompt("Contraseña inicial para este dueño (mínimo 8 caracteres):");
                            if (!password || password.length < 8) {
                              alert("La contraseña debe tener al menos 8 caracteres.");
                              return;
                            }
                            const r = await fetch("/api/admin/companies", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                id: c.id,
                                assignOwner: { email, name, password },
                              }),
                            });
                            const d = await r.json();
                            setStatusMsg(r.ok ? d.message || "✅ Dueño asignado." : `❌ ${d.error}`);
                            if (r.ok) loadAll();
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 font-bold bg-amber-100 hover:bg-amber-200 text-amber-950 rounded-lg"
                        >
                          <UserCheck className="w-3.5 h-3.5" /> Asignar dueño propio
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={async () => {
                            const np = prompt(
                              `Nueva contraseña para el dueño de "${c.brandName}" (${c.ownerEmail}) (mínimo 8 caracteres):`
                            );
                            if (!np || np.length < 8) return;
                            const r = await fetch("/api/admin/companies", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ id: c.id, resetOwnerPassword: np }),
                            });
                            if (r.ok) setStatusMsg(`✅ Contraseña actualizada para ${c.ownerEmail}.`);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 font-semibold bg-sky-50 hover:bg-sky-100 text-[#0070C0] rounded-lg"
                        >
                          <KeyRound className="w-3.5 h-3.5" /> Clave dueño
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={async () => {
                          const nextActive = !c.active;
                          let reason = "";
                          if (!nextActive) {
                            const input = prompt(
                              `Motivo de suspensión para "${c.brandName}":`,
                              "Mensualidad pendiente"
                            );
                            if (input === null) return;
                            reason = input;
                          }
                          const r = await fetch("/api/admin/companies", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              id: c.id,
                              active: nextActive,
                              suspendedReason: nextActive ? "" : reason,
                            }),
                          });
                          const d = await r.json();
                          if (r.ok) {
                            setStatusMsg(
                              nextActive
                                ? `✅ "${c.brandName}" reactivada.`
                                : `⛔ "${c.brandName}" suspendida.`
                            );
                            loadAll();
                          } else {
                            setStatusMsg(`❌ ${d.error}`);
                          }
                        }}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 font-bold rounded-lg ${
                          c.active
                            ? "bg-rose-600 hover:bg-rose-700 text-white"
                            : "bg-emerald-600 hover:bg-emerald-700 text-white"
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" /> {c.active ? "Suspender" : "Activar"}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const confirmText = prompt(
                            `¿Eliminar permanentemente "${c.brandName}" y todos sus datos? Escribe ELIMINAR para confirmar:`
                          );
                          if (confirmText !== "ELIMINAR") return;
                          const r = await fetch(`/api/admin/companies?id=${encodeURIComponent(c.id)}`, {
                            method: "DELETE",
                          });
                          const d = await r.json();
                          if (r.ok) {
                            setStatusMsg(d.message || `🗑️ "${c.brandName}" eliminada.`);
                            loadAll();
                          } else {
                            setStatusMsg(`❌ ${d.error}`);
                          }
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 font-bold rounded-lg bg-slate-100 hover:bg-rose-100 text-rose-700 border border-rose-200"
                        title="Eliminar cuenta de prueba o empresa"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Eliminar
                      </button>
                    </div>
                  </div>

                  {/* Aggregate usage counters ONLY (zero private data) */}
                  <div className="flex flex-wrap items-center gap-2 text-[11px] pt-2 border-t border-slate-100">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                      👥 {c.stats.clientsCount} contactos
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                      💬 {c.stats.conversationsCount} chats
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                      📄 {c.stats.quotesCount} proformas
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                      🧑‍💼 {c.stats.agentsCount} vendedores
                    </span>
                    <span className="ml-auto flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleCompanyModule(c, "fe_cr_44")}
                        title="Encender o apagar Facturación Electrónica CR 4.4 para esta empresa"
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-extrabold border transition ${
                          (c.enabledModules || []).includes("fe_cr_44")
                            ? "bg-sky-700 text-white border-sky-800 hover:bg-sky-800"
                            : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200"
                        }`}
                      >
                        🧾 FE 4.4 {(c.enabledModules || []).includes("fe_cr_44") ? "ON" : "OFF"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedModulesId(expandedModulesId === c.id ? null : c.id)
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-[#140A33] font-extrabold border border-indigo-200"
                      >
                        <SlidersHorizontal className="w-3 h-3" />
                        Módulos ({(c.enabledModules || []).length}/{CRM_MODULES.length})
                        {c.hasCustomModules ? " · Custom" : ""}
                      </button>
                      <span className={`px-2 py-0.5 rounded font-bold ${c.connections.whatsapp ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-400"}`}>
                        WA
                      </span>
                      <span className={`px-2 py-0.5 rounded font-bold ${c.connections.social ? "bg-indigo-100 text-indigo-800" : "bg-slate-100 text-slate-400"}`}>
                        FB/IG
                      </span>
                      <span className={`px-2 py-0.5 rounded font-bold ${c.connections.email ? "bg-sky-100 text-sky-800" : "bg-slate-100 text-slate-400"}`}>
                        Mail
                      </span>
                      <span className={`px-2 py-0.5 rounded font-bold ${c.connections.ai ? "bg-purple-100 text-purple-800" : "bg-slate-100 text-slate-400"}`}>
                        IA
                      </span>
                    </span>
                  </div>

                  {/* Interactive Per-Company Module ON/OFF Switches */}
                  {expandedModulesId === c.id && (
                    <div className="pt-3 border-t border-slate-200 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="font-extrabold text-[#140A33]">
                          🎛️ Encender / Apagar módulos para «{c.brandName}» (efecto inmediato):
                        </span>
                        {c.hasCustomModules && (
                          <button
                            type="button"
                            onClick={() => resetCompanyModules(c)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                          >
                            <RotateCcw className="w-3 h-3" /> Restaurar preset {c.plan}
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                        {CRM_MODULES.map((mod) => {
                          const isOn = (c.enabledModules || []).includes(mod.key);
                          return (
                            <button
                              key={mod.key}
                              type="button"
                              onClick={() => toggleCompanyModule(c, mod.key)}
                              title={mod.description}
                              className={`p-2.5 rounded-xl border text-left transition flex items-start justify-between gap-1.5 ${
                                mod.isVertical
                                  ? isOn
                                    ? "bg-slate-950 border-[#C8B595] text-[#FFF6ED] hover:bg-slate-900"
                                    : "bg-indigo-50/40 border-indigo-200/80 text-slate-600 hover:bg-indigo-50"
                                  : isOn
                                  ? "bg-emerald-50 border-emerald-300 text-emerald-950 hover:bg-emerald-100/70"
                                  : "bg-slate-50 border-slate-200 text-slate-400 hover:bg-slate-100"
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="font-extrabold text-[11px] truncate">{mod.shortLabel}</div>
                                <div className="text-[10px] opacity-80 truncate">
                                  {mod.key === "hotel_mode"
                                    ? isOn
                                      ? "StaySuite Activo"
                                      : "Vertical Hotel"
                                    : mod.key === "fe_cr_44"
                                    ? isOn
                                      ? "FE CR 4.4 Activa"
                                      : "Facturación Hacienda CR"
                                    : isOn
                                    ? "Encendido"
                                    : "Apagado"}
                                </div>
                              </div>
                              <span
                                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px] font-black ${
                                  mod.isVertical && isOn
                                    ? "bg-[#C8B595] text-slate-950"
                                    : isOn
                                    ? "bg-emerald-600 text-white"
                                    : "bg-slate-200 text-slate-500"
                                }`}
                              >
                                {isOn ? <Check className="w-3 h-3" /> : "✕"}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Danger Zone: v2.0 Cleanup — Leave Only SuperAdmin Active */}
            <div className="bg-rose-50/70 rounded-2xl border border-rose-200 p-5 flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="space-y-1 max-w-2xl">
                <div className="font-extrabold text-rose-950 text-sm flex items-center gap-1.5">
                  <Trash2 className="w-4 h-4 text-rose-600" /> Reinicio v2.0 — Dejar solo la cuenta del SuperAdmin
                </div>
                <p className="text-rose-900/80 leading-relaxed">
                  Elimina todos los usuarios creados en base de datos y las empresas adicionales (puedes conservar la empresa principal <code>default</code> bajo SuperAdmin o borrar absolutamente todo). Todas las sesiones anteriores ya fueron invalidadas automáticamente con v2.0.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const conf = prompt(
                      'Esto borrará TODOS los usuarios creados y todas las empresas excepto "default" (que quedará bajo SuperAdmin). Escribe REINICIAR-V2 para confirmar:'
                    );
                    if (conf !== "REINICIAR-V2") return;
                    const r = await fetch("/api/admin/purge-accounts", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ confirm: "REINICIAR-V2", keepDefault: true }),
                    });
                    const d = await r.json();
                    if (r.ok) {
                      setStatusMsg(d.message || "✅ Cuentas eliminadas.");
                      loadAll();
                    } else {
                      setStatusMsg(`❌ ${d.error || "Error al limpiar cuentas."}`);
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold transition"
                >
                  Limpiar cuentas (conservar default)
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const conf = prompt(
                      '⚠️ Esto borrará TODOS los usuarios y TODAS las empresas (incluida "default") para iniciar 100% en blanco solo con SuperAdmin. Escribe REINICIAR-V2 para confirmar:'
                    );
                    if (conf !== "REINICIAR-V2") return;
                    const r = await fetch("/api/admin/purge-accounts", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ confirm: "REINICIAR-V2", keepDefault: false }),
                    });
                    const d = await r.json();
                    if (r.ok) {
                      setStatusMsg(d.message || "✅ Limpieza total completada.");
                      loadAll();
                    } else {
                      setStatusMsg(`❌ ${d.error || "Error al limpiar cuentas."}`);
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl border border-rose-300 bg-white hover:bg-rose-100 text-rose-700 font-bold transition"
                >
                  Borrar todo (inicio en blanco)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: DEDICATED PLATFORM ADMINS (ZERO ACCESS TO TENANT DATA) */}
        {tab === "admins" && (
          <div className="space-y-5 text-xs">
            <form
              onSubmit={handleCreateAdmin}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
            >
              <div className="font-extrabold text-[#140A33] text-sm flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-amber-500" /> Crear Administrador SaaS Independiente (Sin acceso a datos de clientes)
              </div>
              <p className="text-slate-500">
                Al iniciar sesión con este correo en <code>/login</code>, entra directo a esta consola <code>/admin</code> para controlar suscripciones y planes. Nunca podrá abrir los chats, contactos ni proformas de ninguna empresa cliente.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <input
                  required
                  value={newAdmin.name}
                  onChange={(e) => setNewAdmin({ ...newAdmin, name: e.target.value })}
                  placeholder="Nombre (ej. Admin Impulsa) *"
                  className="px-3 py-2 border border-slate-200 rounded-xl"
                />
                <input
                  required
                  type="email"
                  value={newAdmin.email}
                  onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })}
                  placeholder="Correo administrativo (ej. admin@impulsacrm.cr) *"
                  className="px-3 py-2 border border-slate-200 rounded-xl"
                />
                <input
                  required
                  type="password"
                  minLength={8}
                  value={newAdmin.password}
                  onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })}
                  placeholder="Contraseña segura (8+ caracteres) *"
                  className="px-3 py-2 border border-slate-200 rounded-xl"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-[#140A33] hover:bg-indigo-950 text-white font-extrabold disabled:opacity-50"
                >
                  {busy ? "Creando..." : "🛡️ Crear Admin SaaS"}
                </button>
              </div>
            </form>

            <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
              {admins.map((a) => (
                <div key={a.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                      <span>{a.name}</span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                          a.active ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {a.active ? "● ACTIVO" : "PAUSADO"}
                      </span>
                    </div>
                    <div className="text-slate-500">
                      {a.email} · Rol: <strong>PLATFORM_ADMIN (Solo Consola SaaS)</strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const r = await fetch("/api/admin/users", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ id: a.id, active: !a.active }),
                        });
                        const d = await r.json();
                        if (r.ok) loadAll();
                        else setStatusMsg(`❌ ${d.error}`);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 font-bold hover:bg-slate-50"
                    >
                      {a.active ? "Pausar" : "Activar"}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const np = prompt(`Nueva contraseña para ${a.email} (mínimo 8 caracteres):`);
                        if (!np || np.length < 8) return;
                        const r = await fetch("/api/admin/users", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ id: a.id, newPassword: np }),
                        });
                        if (r.ok) setStatusMsg(`✅ Contraseña actualizada para ${a.email}.`);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-sky-50 text-[#0070C0] font-bold hover:bg-sky-100"
                    >
                      Clave
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!confirm(`¿Eliminar al administrador SaaS ${a.email}?`)) return;
                        const r = await fetch(`/api/admin/users?id=${encodeURIComponent(a.id)}`, { method: "DELETE" });
                        const d = await r.json();
                        if (r.ok) loadAll();
                        else setStatusMsg(`❌ ${d.error}`);
                      }}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
              {admins.length === 0 && (
                <div className="p-6 text-center text-slate-400">
                  Aún no has creado un usuario Administrador SaaS independiente. Créalo arriba (ej. <code>admin@impulsacrm.cr</code>) y podrás administrar todas las empresas sin ver la información de ningún cliente.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: CLOUD BACKUPS IN POSTGRESQL (ALL 19 TABLES · ZERO DATA EXPOSURE) */}
        {tab === "backups" && (
          <div className="space-y-5 text-xs">
            <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Database className="w-5 h-5 text-[#0070C0] shrink-0 mt-0.5" />
                <div>
                  <div className="font-extrabold text-sky-950 text-sm">
                    Respaldos Versionados en la Nube (PostgreSQL · 25 Tablas Completas)
                  </div>
                  <p className="text-sky-900/80 mt-0.5 leading-relaxed">
                    Guarda instantáneas completas selladas directamente en la nube (empresas, usuarios, clientes, chats, proformas, abonos, citas, llamadas VoIP, campañas, ciclo 1-7-90, documentos IA, auditoría y configuraciones). El sistema guarda automáticamente un <strong>Respaldo Maestro cada domingo a las 2:00 AM</strong> y retiene las últimas 12 copias por alcance, sin depender de SMTP.
                  </p>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleSaveCloudBackup}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
            >
              <div className="font-extrabold text-[#140A33] text-sm flex items-center gap-1.5">
                <Cloud className="w-4 h-4 text-[#0070C0]" /> Crear Punto de Restauración en la Nube Ahora
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <select
                  value={backupTargetWs}
                  onChange={(e) => setBackupTargetWs(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-xl bg-white font-bold"
                >
                  <option value="ALL">🌐 Todas las empresas (Respaldo Maestro)</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      🏢 Solo {c.brandName} ({c.id})
                    </option>
                  ))}
                </select>
                <input
                  value={backupLabel}
                  onChange={(e) => setBackupLabel(e.target.value)}
                  placeholder="Etiqueta opcional (ej. Pre-lanzamiento)"
                  className="px-3 py-2 border border-slate-200 rounded-xl"
                />
                <input
                  type="email"
                  value={backupEmailCopy}
                  onChange={(e) => setBackupEmailCopy(e.target.value)}
                  placeholder="Copia por correo opcional (requiere SMTP)"
                  className="px-3 py-2 border border-slate-200 rounded-xl"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#0070C0] hover:bg-[#005a9e] text-white font-extrabold disabled:opacity-50"
                >
                  <Cloud className="w-4 h-4" />
                  {busy ? "Guardando en la nube..." : "Guardar Respaldo en la Nube Ahora"}
                </button>
              </div>
            </form>

            <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
              {snapshots.map((s) => (
                <div key={s.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-slate-900 text-sm">{s.label}</span>
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                          s.trigger.startsWith("CRON")
                            ? "bg-indigo-100 text-indigo-800"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {s.trigger.startsWith("CRON") ? "🤖 AUTOMÁTICO" : "👆 MANUAL"}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {s.workspaceId === "ALL" ? "🌐 TODAS LAS EMPRESAS" : `🏢 ${s.workspaceId}`}
                      </span>
                      <span className="text-[10px] font-mono text-slate-500">{s.sizeKb} KB</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Guardado:{" "}
                      <strong>
                        {new Date(s.createdAt).toLocaleString("es-CR", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </strong>{" "}
                      · Por: {s.createdBy || "sistema"}
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[10px] pt-0.5">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                        🏢 {s.counts.company ?? 0} empresas
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                        👥 {s.counts.clients ?? 0} contactos
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                        💬 {s.counts.conversations ?? 0} chats
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                        📄 {s.counts.quotes ?? 0} proformas
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                        📦 {s.counts.products ?? 0} productos
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                        📅 {s.counts.bookings ?? 0} citas
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                        📞 {s.counts.whatsAppCalls ?? 0} llamadas
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`/api/admin/backups?downloadId=${encodeURIComponent(s.id)}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold"
                    >
                      <Download className="w-3.5 h-3.5" /> Descargar .json
                    </a>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        if (
                          !confirm(
                            `¿Restaurar en producción el respaldo "${s.label}" (${new Date(
                              s.createdAt
                            ).toLocaleString("es-CR")})?\n\nEsto recuperará los registros guardados en ese punto de restauración.`
                          )
                        ) {
                          return;
                        }
                        setBusy(true);
                        setStatusMsg("");
                        try {
                          const r = await fetch("/api/admin/backups", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ action: "restore_snapshot", snapshotId: s.id }),
                          });
                          const d = await r.json();
                          setStatusMsg(r.ok ? d.message || "✅ Respaldo restaurado." : `❌ ${d.error}`);
                          if (r.ok) loadAll();
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Restaurar
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        if (!confirm(`¿Eliminar el respaldo en la nube "${s.label}"?`)) return;
                        const r = await fetch(`/api/admin/backups?id=${encodeURIComponent(s.id)}`, {
                          method: "DELETE",
                        });
                        if (r.ok) {
                          setStatusMsg(`🗑️ Respaldo "${s.label}" eliminado de la nube.`);
                          loadAll();
                        }
                      }}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                      title="Eliminar respaldo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
              {snapshots.length === 0 && (
                <div className="p-8 text-center text-slate-400 space-y-2">
                  <Cloud className="w-8 h-8 mx-auto text-slate-300" />
                  <div className="font-bold text-slate-600">
                    Todavía no hay puntos de restauración guardados en la nube.
                  </div>
                  <div>
                    Haz clic arriba en <strong>«Guardar Respaldo en la Nube Ahora»</strong> para crear tu primera copia sellada de las 25 tablas en PostgreSQL.
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
