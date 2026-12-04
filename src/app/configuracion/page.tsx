"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  Mail,
  MessageCircle,
  Bot,
  ShieldCheck,
  Save,
  Copy,
  Download,
  RefreshCw,
  Plus,
  Trash2,
  Users,
  Crown,
  Upload,
  KeyRound,
  Power,
  Rocket,
  Cloud,
  RotateCcw,
  Eye,
  ExternalLink,
  X,
} from "lucide-react";
import { stripWhiteBackground } from "@/lib/remove-white-bg";
import { VanguardHubPanel } from "@/components/VanguardHubPanel";
import type {
  AdminCompanyRow,
  BankAccount,
  CloudSnapshotItem,
  ConfigTab,
  EmailAccountItem,
  TeamMember,
} from "./types";
import { TeamTab } from "./components/TeamTab";
import { AdminCompaniesTab } from "./components/AdminCompaniesTab";

export default function ConfiguracionPage() {
  const [tab, setTab] = useState<ConfigTab>("company");
  const [company, setCompany] = useState<Record<string, unknown>>({});
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [integrations, setIntegrations] = useState<Record<string, unknown>>({});
  const [emailAccounts, setEmailAccounts] = useState<EmailAccountItem[]>([]);
  const [userRole, setUserRole] = useState<string>("OWNER");
  const [teamOwner, setTeamOwner] = useState<TeamMember | null>(null);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [canManageTeam, setCanManageTeam] = useState(true);
  const [newSeller, setNewSeller] = useState({ name: "", email: "", password: "" });
  const [adminCompanies, setAdminCompanies] = useState<AdminCompanyRow[]>([]);
  const [cloudSnapshots, setCloudSnapshots] = useState<CloudSnapshotItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [testing, setTesting] = useState(false);
  const [testWaPhone, setTestWaPhone] = useState("");
  const [metaOAuthReady, setMetaOAuthReady] = useState(true);
  const [metaChannels, setMetaChannels] = useState({ whatsapp: false, facebook: false, instagram: false });
  const [showMetaAdvanced, setShowMetaAdvanced] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);

  const openProformaPreview = () => {
    setPreviewModalOpen(true);
  };

  const closeProformaPreview = () => {
    setPreviewModalOpen(false);
  };

  const handleRealPreviewPdf = async (mode: "open" | "download") => {
    setPreviewLoading(true);
    setStatusMsg("");
    try {
      const res = await fetch("/api/quotes/preview-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...company,
          bankAccountsJson: JSON.stringify(bankAccounts),
        }),
      });
      if (!res.ok) {
        setStatusMsg("❌ No se pudo generar el PDF real de muestra.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      if (mode === "download") {
        const a = document.createElement("a");
        a.href = url;
        a.download = `proforma-muestra-${Number(company.nextQuoteNumber || 1001)}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      } else {
        window.open(url, "_blank", "noopener,noreferrer");
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      setStatusMsg("❌ Error de conexión generando el PDF de muestra.");
    } finally {
      setPreviewLoading(false);
    }
  };

  const loadCloudSnapshots = async () => {
    const r = await fetch("/api/backup?cloud=1");
    if (r.ok) {
      const d = await r.json();
      setCloudSnapshots(d.snapshots || []);
    }
  };

  const loadAdminCompanies = async () => {
    const r = await fetch("/api/admin/companies");
    if (r.ok) {
      const d = await r.json();
      setAdminCompanies(d.companies || []);
    }
  };

  const loadTeam = async () => {
    const r = await fetch("/api/team");
    if (r.ok) {
      const d = await r.json();
      setTeamOwner(d.owner || null);
      setTeamMembers(d.members || []);
      setCanManageTeam(Boolean(d.canManage));
    }
  };

  const load = async () => {
    const [res, accRes, wsRes] = await Promise.all([
      fetch("/api/settings"),
      fetch("/api/email-accounts"),
      fetch("/api/workspaces", { cache: "no-store" }),
    ]);
    const [data, accData, wsData] = await Promise.all([res.json(), accRes.json(), wsRes.json()]);
    setCompany(data.company || {});
    setBankAccounts(data.company?.bankAccounts || []);
    setIntegrations(data.integrations || {});
    if (typeof data.metaOAuthReady === "boolean") setMetaOAuthReady(data.metaOAuthReady);
    if (data.metaChannels) setMetaChannels(data.metaChannels);
    setEmailAccounts(accData.accounts || []);
    const role = String(wsData?.role || "OWNER");
    setUserRole(role);
    loadTeam();
    loadCloudSnapshots();
    if (role === "SUPERADMIN") {
      loadAdminCompanies();
    }
  };

  const handleLogoUpload = (file: File) => {
    const isSvg = file.type === "image/svg+xml" || /\.svg$/i.test(file.name);
    if (!isSvg && !file.type.startsWith("image/")) {
      setStatusMsg("❌ Selecciona un archivo SVG, PNG, JPG o WebP.");
      return;
    }

    if (isSvg) {
      if (file.size > 300_000) {
        setStatusMsg("❌ El archivo SVG es demasiado pesado (máximo 300 KB).");
        return;
      }
      const textReader = new FileReader();
      textReader.onload = () => {
        const rawSvg = String(textReader.result || "");
        const cleanSvg = rawSvg
          .replace(/<script[\s\S]*?<\/script>/gi, "")
          .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
        const encoded = btoa(unescape(encodeURIComponent(cleanSvg)));
        const dataUrl = `data:image/svg+xml;base64,${encoded}`;
        setCompany((prev) => ({ ...prev, logoPath: dataUrl }));
        setStatusMsg("✅ Logo SVG vectorial cargado sin fondo. Haz clic en «Guardar Configuración» para aplicarlo en el ingreso y Proformas.");
      };
      textReader.readAsText(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 960;
        const maxH = 360;
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const rawDataUrl = canvas.toDataURL("image/png");
        stripWhiteBackground(rawDataUrl).then((transparentUrl) => {
          setCompany((prev) => ({ ...prev, logoPath: transparentUrl }));
          setStatusMsg("✅ Logo HD cargado sin fondo blanco. Haz clic en «Guardar Configuración» para aplicarlo en el ingreso y Proformas PDF.");
        });
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    load();
    if (typeof window !== "undefined") {
      const qs = new URLSearchParams(window.location.search);
      const qTab = qs.get("tab");
      const metaOk = qs.get("meta_connected");
      const metaErr = qs.get("meta_error");
      if (
        qTab === "company" ||
        qTab === "email" ||
        qTab === "meta" ||
        qTab === "ai" ||
        qTab === "team" ||
        qTab === "vanguardia" ||
        qTab === "backup"
      ) {
        setTab(qTab);
      }
      if (metaOk) setStatusMsg(`✅ Meta conectado en 1 clic · ${metaOk}`);
      if (metaErr) setStatusMsg(`❌ Error Meta OAuth: ${metaErr}`);
      if (qTab || metaOk || metaErr) {
        window.history.replaceState({}, "", window.location.pathname);
      }
    }
  }, []);

  const saveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg("");
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company: { ...company, bankAccounts },
          integrations,
        }),
      });
      if (res.ok) {
        try {
          localStorage.setItem(
            "impulsa_login_brand",
            JSON.stringify({
              workspaceId: String(company.id || ""),
              brandName: String(company.brandName || ""),
              logoPath: String(company.logoPath || ""),
              primaryColor: String(company.primaryColor || "#22115d"),
            })
          );
        } catch {
          // ignore storage error
        }
        setStatusMsg("✅ Configuración guardada correctamente. Tu logo ya está activo en el ingreso (/login) y Proformas.");
      }
    } finally {
      setSaving(false);
    }
  };

  const saveEmailAccount = async (acc: EmailAccountItem) => {
    setTesting(true);
    setStatusMsg("");
    try {
      const res = await fetch("/api/email-accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(acc),
      });
      const data = await res.json();
      if (res.ok) {
        setStatusMsg(`✅ Cuenta ${acc.email} guardada correctamente.`);
        await load();
        return data.account?.id as string | undefined;
      } else {
        setStatusMsg(`❌ ${data.error || "Error guardando cuenta."}`);
      }
    } finally {
      setTesting(false);
    }
    return undefined;
  };

  const deleteEmailAccount = async (id?: string) => {
    if (!id) {
      setEmailAccounts((prev) => prev.filter((a) => a.id));
      return;
    }
    if (!confirm("¿Eliminar esta cuenta de correo?")) return;
    await fetch(`/api/email-accounts?id=${id}`, { method: "DELETE" });
    load();
  };

  const testMailAccount = async (acc: EmailAccountItem, action: "test_smtp" | "test_imap" | "sync") => {
    setTesting(true);
    setStatusMsg("");
    try {
      const savedId = await saveEmailAccount(acc);
      const res = await fetch("/api/email/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, accountId: savedId || acc.id }),
      });
      const data = await res.json();
      setStatusMsg(data.ok ? `✅ ${data.message}` : `❌ ${data.error}`);
    } finally {
      setTesting(false);
    }
  };

  const addNewMailboxCard = () => {
    setEmailAccounts((prev) => [
      ...prev,
      {
        label: "Nueva Cuenta",
        email: "",
        fromName: String(company.brandName || "Mi Empresa"),
        smtpHost: "",
        smtpPort: 465,
        smtpSecure: true,
        smtpUser: "",
        smtpPass: "",
        imapHost: "",
        imapPort: 993,
        imapSecure: true,
        imapUser: "",
        imapPass: "",
        isDefault: prev.length === 0,
        active: true,
      },
    ]);
  };

  const testMetaApi = async (
    action: "verify" | "send_test" | "verify_social",
    mode: "template" | "text" = "template"
  ) => {
    setTesting(true);
    setStatusMsg("");
    try {
      await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ integrations }),
      });
      const res = await fetch("/api/meta/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, to: testWaPhone, mode }),
      });
      const data = await res.json();
      if (data.ok && data.metaIgAccountId) {
        setIntegrations((prev) => ({ ...prev, metaIgAccountId: data.metaIgAccountId }));
      }
      setStatusMsg(data.ok ? `✅ ${data.message}` : `❌ ${data.error}`);
    } finally {
      setTesting(false);
    }
  };

  const webhookEndpoint =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/webhooks/meta`
      : "http://localhost:3000/api/webhooks/meta";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Configuración, Integraciones y Respaldos</h1>
        <p className="text-sm text-slate-500">
          Conecta WhatsApp, Messenger e Instagram en 1 clic, correo corporativo, Agente de IA, equipo de ventas y datos de tu empresa.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "company", label: "Empresa y Proforma", icon: Building2 },
          { id: "email", label: "Correo SMTP / IMAP", icon: Mail },
          { id: "meta", label: "Meta Cloud API & WhatsApp", icon: MessageCircle },
          { id: "ai", label: "Agente de IA", icon: Bot },
          { id: "team", label: "Equipo y Vendedores", icon: Users },
          { id: "vanguardia", label: "Vanguardia · Tienda · API · Auditoría", icon: Rocket },
          { id: "backup", label: "Respaldos y Nube", icon: ShieldCheck },
          ...(userRole === "SUPERADMIN"
            ? [{ id: "admin", label: "Admin Compañías (SaaS)", icon: Crown }]
            : []),
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
                tab === t.id
                  ? "bg-[#0070C0] text-white shadow-sm"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {statusMsg && (
        <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs font-medium text-sky-900 flex items-center justify-between">
          <span>{statusMsg}</span>
          <button onClick={() => setStatusMsg("")}>✕</button>
        </div>
      )}

      <form onSubmit={saveAll} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
        {/* TAB 1: COMPANY */}
        {tab === "company" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900">Identidad Visual, Marca y Datos de Proforma PDF</h2>
              <button
                type="button"
                onClick={openProformaPreview}
                disabled={previewLoading}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl border border-[#0070C0]/30 bg-sky-50 hover:bg-sky-100 text-[#0070C0] transition disabled:opacity-60"
              >
                <Eye className="w-4 h-4" />
                {previewLoading ? "Generando vista previa..." : "Vista previa del machote PDF"}
              </button>
            </div>

            {/* Brand Colors & Logo per Company (Multi-tenant branding) */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-4 items-center text-sm">
              <div>
                <label className="text-xs font-semibold text-slate-600">Nombre Comercial (Workspace)</label>
                <input
                  value={String(company.brandName || "")}
                  onChange={(e) => setCompany({ ...company, brandName: e.target.value })}
                  className="w-full mt-1 px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Color principal de la interfaz</label>
                <div className="flex items-center gap-2 mt-1">
                  <input
                    type="color"
                    value={String(company.primaryColor || "#1E1046")}
                    onChange={(e) => setCompany({ ...company, primaryColor: e.target.value })}
                    className="h-9 w-12 rounded-lg border border-slate-200 cursor-pointer"
                  />
                  {[
                    { label: "Impulsa", hex: "#1E1046" },
                    { label: "Azul Corporativo", hex: "#0070C0" },
                    { label: "Esmeralda", hex: "#065F46" },
                  ].map((p) => (
                    <button
                      type="button"
                      key={p.hex}
                      onClick={() => setCompany({ ...company, primaryColor: p.hex })}
                      className="px-2 py-1 text-[11px] font-semibold bg-white border border-slate-200 rounded-lg hover:bg-slate-100"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-600 block">
                  Logotipo de la Empresa (SVG sin fondo o PNG HD · Ingreso y Proformas)
                </label>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {String(company.logoPath || "").trim() ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={String(company.logoPath)}
                      alt="Logo empresa"
                      className="h-11 max-w-[160px] object-contain bg-transparent"
                    />
                  ) : (
                    <span className="text-[11px] text-slate-400 italic">Sin logo</span>
                  )}
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0070C0] hover:bg-[#005a9e] text-white text-xs font-bold rounded-lg cursor-pointer">
                    <Upload className="w-3.5 h-3.5" /> Subir Logo (SVG / PNG)
                    <input
                      type="file"
                      accept="image/svg+xml,image/png,image/jpeg,image/webp,.svg"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleLogoUpload(f);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {String(company.logoPath || "").trim() && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const wsId = String(company.id || "default");
                          const url = `${window.location.origin}/login?workspace=${encodeURIComponent(wsId)}`;
                          navigator.clipboard?.writeText(url);
                          setStatusMsg(`✅ Enlace de ingreso con tu logo copiado: ${url}`);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50"
                        title="Copiar enlace de /login personalizado con tu logo"
                      >
                        <Copy className="w-3 h-3" /> Enlace ingreso
                      </button>
                      <button
                        type="button"
                        onClick={() => setCompany({ ...company, logoPath: "" })}
                        className="px-2 py-1.5 text-[11px] font-semibold bg-white border border-slate-200 text-rose-600 rounded-lg hover:bg-rose-50"
                      >
                        Quitar
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="text-xs font-semibold text-slate-600">Razón Social</label>
                <input
                  value={String(company.companyName || "")}
                  onChange={(e) => setCompany({ ...company, companyName: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Cédula Jurídica</label>
                <input
                  value={String(company.legalId || "")}
                  onChange={(e) => setCompany({ ...company, legalId: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="md:col-span-2">
                <label className="text-xs font-semibold text-slate-600">Dirección</label>
                <input
                  value={String(company.address || "")}
                  onChange={(e) => setCompany({ ...company, address: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Teléfono oficina</label>
                <input
                  value={String(company.phone || "")}
                  onChange={(e) => setCompany({ ...company, phone: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">WhatsApp comercial</label>
                <input
                  value={String(company.whatsapp || "")}
                  onChange={(e) => setCompany({ ...company, whatsapp: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">SINPE Móvil</label>
                <input
                  value={String(company.sinpePhone || "")}
                  onChange={(e) => setCompany({ ...company, sinpePhone: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Siguiente N.º de Proforma</label>
                <input
                  type="number"
                  min={1}
                  value={
                    company.nextQuoteNumber === "" || company.nextQuoteNumber === undefined
                      ? ""
                      : String(company.nextQuoteNumber)
                  }
                  onChange={(e) => {
                    const raw = e.target.value;
                    setCompany({
                      ...company,
                      nextQuoteNumber: raw === "" ? "" : Math.max(1, parseInt(raw, 10) || 1),
                    });
                  }}
                  placeholder="1"
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl font-bold text-rose-700"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Correo Ventas</label>
                <input
                  value={String(company.email || "")}
                  onChange={(e) => setCompany({ ...company, email: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Correo Factura Electrónica</label>
                <input
                  value={String(company.billingEmail || "")}
                  onChange={(e) => setCompany({ ...company, billingEmail: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="md:col-span-2">
                <label className="text-xs font-semibold text-slate-600">Frase pie de página (Banner azul)</label>
                <input
                  value={String(company.footerMotto || "")}
                  onChange={(e) => setCompany({ ...company, footerMotto: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-sm font-bold text-slate-800">Cuentas Bancarias (PDF Proforma)</h3>
                <button
                  type="button"
                  onClick={() => setBankAccounts([...bankAccounts, { bank: "", accountNumber: "", iban: "" }])}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-[#22115d] text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" /> Agregar cuenta bancaria
                </button>
              </div>
              {bankAccounts.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
                  Sin cuentas bancarias aún. Haz clic en «Agregar cuenta bancaria» para incluirlas en tus Proformas PDF.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {bankAccounts.map((b, i) => (
                    <div key={i} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                      <div className="flex items-center gap-2">
                        <input
                          value={b.bank}
                          onChange={(e) => {
                            const next = [...bankAccounts];
                            next[i] = { ...b, bank: e.target.value };
                            setBankAccounts(next);
                          }}
                          placeholder="Nombre del banco"
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-semibold"
                        />
                        <button
                          type="button"
                          onClick={() => setBankAccounts(bankAccounts.filter((_, idx) => idx !== i))}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg shrink-0"
                          title="Eliminar cuenta"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <input
                        value={b.accountNumber}
                        onChange={(e) => {
                          const next = [...bankAccounts];
                          next[i] = { ...b, accountNumber: e.target.value };
                          setBankAccounts(next);
                        }}
                        placeholder="Cuenta corriente"
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                      />
                      <input
                        value={b.iban}
                        onChange={(e) => {
                          const next = [...bankAccounts];
                          next[i] = { ...b, iban: e.target.value };
                          setBankAccounts(next);
                        }}
                        placeholder="Cuenta IBAN (CR...)"
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: EMAIL SMTP/IMAP (Multi-Account) */}
        {tab === "email" && (
          <div className="space-y-5 text-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Cuentas de Correo Corporativo (SMTP + IMAP)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Conecta múltiples correos en la misma empresa (ej. <code>ventas@tuempresa.com</code> y <code>soporte@tuempresa.com</code>). Solo ingresa la contraseña de cada cuenta y pulsa Probar.
                </p>
              </div>
              <button
                type="button"
                onClick={addNewMailboxCard}
                className="btn-brand inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl shrink-0"
              >
                <Plus className="w-4 h-4" /> Agregar otro correo
              </button>
            </div>

            <div className="space-y-4">
              {emailAccounts.map((acc, idx) => {
                const patchAcc = (patch: Partial<EmailAccountItem>) => {
                  setEmailAccounts((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
                  );
                };
                return (
                  <div
                    key={acc.id || `new-${idx}`}
                    className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                      <div className="flex items-center gap-2">
                        <Mail className="w-4 h-4 text-[#22115d]" />
                        <span className="font-bold text-slate-900">
                          {acc.email || "Nueva cuenta corporativa"}
                        </span>
                        {acc.isDefault && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-900">
                            Predeterminada
                          </span>
                        )}
                        {acc.smtpPass && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                            Contraseña guardada
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={testing}
                          onClick={() => saveEmailAccount(acc)}
                          className="px-3 py-1.5 text-xs font-bold bg-slate-900 text-white rounded-lg hover:bg-slate-800"
                        >
                          Guardar
                        </button>
                        <button
                          type="button"
                          disabled={testing}
                          onClick={() => testMailAccount(acc, "test_smtp")}
                          className="px-3 py-1.5 text-xs font-bold bg-white border border-slate-200 text-[#0070C0] rounded-lg hover:bg-sky-50"
                        >
                          Probar SMTP
                        </button>
                        <button
                          type="button"
                          disabled={testing}
                          onClick={() => testMailAccount(acc, "test_imap")}
                          className="px-3 py-1.5 text-xs font-bold bg-white border border-slate-200 text-emerald-700 rounded-lg hover:bg-emerald-50"
                        >
                          Probar IMAP
                        </button>
                        <button
                          type="button"
                          disabled={testing}
                          onClick={() => testMailAccount(acc, "sync")}
                          className="px-3 py-1.5 text-xs font-bold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
                        >
                          Sincronizar INBOX
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteEmailAccount(acc.id)}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                          title="Eliminar cuenta"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="text-xs font-semibold text-slate-600">Etiqueta (ej. Ventas / Uniformes)</label>
                        <input
                          value={acc.label}
                          onChange={(e) => patchAcc({ label: e.target.value })}
                          className="w-full mt-1 px-3 py-2 bg-white border border-slate-200 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-600">Correo electrónico *</label>
                        <input
                          type="email"
                          value={acc.email}
                          onChange={(e) =>
                            patchAcc({
                              email: e.target.value,
                              smtpUser: e.target.value,
                              imapUser: e.target.value,
                            })
                          }
                          placeholder="ventas@tuempresa.com"
                          className="w-full mt-1 px-3 py-2 bg-white border border-slate-200 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-600">Nombre remitente</label>
                        <input
                          value={acc.fromName}
                          onChange={(e) => patchAcc({ fromName: e.target.value })}
                          className="w-full mt-1 px-3 py-2 bg-white border border-slate-200 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-600">Contraseña (SMTP & IMAP)</label>
                        <input
                          type="password"
                          value={acc.smtpPass}
                          onChange={(e) =>
                            patchAcc({ smtpPass: e.target.value, imapPass: e.target.value })
                          }
                          placeholder="Escribe la contraseña de este correo"
                          className="w-full mt-1 px-3 py-2 bg-white border border-indigo-200 rounded-xl"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-600">Servidor SMTP</label>
                        <input
                          value={acc.smtpHost}
                          onChange={(e) => patchAcc({ smtpHost: e.target.value })}
                          className="w-full mt-1 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-600">Puerto SMTP (465 SSL)</label>
                        <input
                          type="number"
                          value={acc.smtpPort}
                          onChange={(e) => patchAcc({ smtpPort: Number(e.target.value) })}
                          className="w-full mt-1 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-600">Servidor IMAP</label>
                        <input
                          value={acc.imapHost}
                          onChange={(e) => patchAcc({ imapHost: e.target.value })}
                          className="w-full mt-1 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-600">Puerto IMAP (993 SSL)</label>
                        <input
                          type="number"
                          value={acc.imapPort}
                          onChange={(e) => patchAcc({ imapPort: Number(e.target.value) })}
                          className="w-full mt-1 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                      <label className="flex items-center gap-1.5 font-medium">
                        <input
                          type="checkbox"
                          checked={acc.smtpSecure}
                          onChange={(e) => patchAcc({ smtpSecure: e.target.checked, imapSecure: e.target.checked })}
                        />
                        SSL/TLS activado (465 / 993)
                      </label>
                      <label className="flex items-center gap-1.5 font-medium">
                        <input
                          type="checkbox"
                          checked={acc.isDefault}
                          onChange={(e) => patchAcc({ isDefault: e.target.checked })}
                        />
                        Usar como correo predeterminado al enviar Proformas
                      </label>
                    </div>
                  </div>
                );
              })}
              {emailAccounts.length === 0 && (
                <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-2xl">
                  No hay cuentas de correo en esta empresa todavía. Haz clic en &ldquo;Agregar otro correo&rdquo;.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: META CLOUD API */}
        {tab === "meta" && (
          <div className="space-y-5 text-sm">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                WhatsApp Business, Messenger, Instagram y Meta Ads
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Conecta todos tus canales de Meta en 1 clic: el CRM configura automáticamente permisos, tokens permanentes y webhooks.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-blue-950 flex items-center gap-2 flex-wrap">
                    <span>Conexión Rápida en 1 clic (WhatsApp + Facebook Messenger + Instagram)</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        metaOAuthReady
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {metaOAuthReady ? "OAuth 1 clic listo" : "Falta META_MASTER_APP_ID/SECRET"}
                    </span>
                  </div>
                  <p className="text-xs text-blue-900/80 mt-0.5">
                    Inicia sesión con tu cuenta de Facebook y el CRM detecta y configura automáticamente tu WhatsApp Business, Página de Facebook, Instagram Profesional, tokens permanentes y webhooks.
                  </p>
                </div>
                <a
                  href="/api/meta/oauth/start"
                  className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow-sm whitespace-nowrap"
                >
                  {metaChannels.whatsapp || metaChannels.facebook || metaChannels.instagram
                    ? "Reconectar / Actualizar Meta (1 clic)"
                    : "Conectar con Meta (1 clic)"}
                </a>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span
                  className={`px-2.5 py-1 rounded-lg font-bold border ${
                    metaChannels.whatsapp
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-white border-slate-200 text-slate-500"
                  }`}
                >
                  {metaChannels.whatsapp ? "✅ WhatsApp conectado" : "○ WhatsApp pendiente"}
                </span>
                <span
                  className={`px-2.5 py-1 rounded-lg font-bold border ${
                    metaChannels.facebook
                      ? "bg-blue-100/70 border-blue-300 text-blue-900"
                      : "bg-white border-slate-200 text-slate-500"
                  }`}
                >
                  {metaChannels.facebook ? "✅ Facebook Messenger conectado" : "○ Messenger pendiente"}
                </span>
                <span
                  className={`px-2.5 py-1 rounded-lg font-bold border ${
                    metaChannels.instagram
                      ? "bg-pink-50 border-pink-200 text-pink-800"
                      : "bg-white border-slate-200 text-slate-500"
                  }`}
                >
                  {metaChannels.instagram ? "✅ Instagram Direct conectado" : "○ Instagram pendiente"}
                </span>
              </div>
            </div>

            {/* Quick Test & Verify Bar (works right after 1-click connect) */}
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2.5 text-xs">
              <div className="font-bold text-emerald-900">Probar tu conexión activa</div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={testing}
                  onClick={() => testMetaApi("verify")}
                  className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold"
                >
                  Verificar WhatsApp
                </button>
                <button
                  type="button"
                  disabled={testing}
                  onClick={() => testMetaApi("verify_social")}
                  className="px-3.5 py-2 bg-[#22115d] hover:bg-indigo-900 text-white rounded-xl font-bold"
                >
                  Verificar Messenger e Instagram
                </button>
                <input
                  value={testWaPhone}
                  onChange={(e) => setTestWaPhone(e.target.value)}
                  placeholder="8888-8888"
                  className="w-32 px-2.5 py-1.5 bg-white border border-emerald-300 rounded-lg text-xs"
                />
                <button
                  type="button"
                  disabled={testing}
                  onClick={() => testMetaApi("send_test", "template")}
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold"
                >
                  Enviar WhatsApp Prueba
                </button>
                <button
                  type="button"
                  disabled={testing}
                  onClick={() => testMetaApi("send_test", "text")}
                  className="px-3 py-2 bg-white border border-emerald-300 text-emerald-900 rounded-xl font-bold"
                >
                  Enviar Texto Libre
                </button>
              </div>
            </div>

            {/* Collapsible Advanced / Manual Meta Configuration */}
            <div className="border border-slate-200 rounded-2xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowMetaAdvanced(!showMetaAdvanced)}
                className="w-full px-4 py-3 bg-slate-50 hover:bg-slate-100 flex items-center justify-between text-xs font-bold text-slate-700"
              >
                <span>⚙️ Configuración Avanzada / Manual (Tokens, IDs y Webhook — solo si necesitas editar a mano)</span>
                <span className="text-[#0070C0]">{showMetaAdvanced ? "Ocultar ▲" : "Mostrar ▼"}</span>
              </button>

              {showMetaAdvanced && (
                <div className="p-4 space-y-5 bg-white border-t border-slate-200">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                    <div className="font-bold text-slate-700">URL del Webhook del CRM (Meta Developers):</div>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 bg-white px-3 py-2 rounded-lg border border-slate-200 text-slate-800 font-mono">
                        {integrations.metaPublicWebhookUrl
                          ? `${String(integrations.metaPublicWebhookUrl).replace(/\/$/, "")}/api/webhooks/meta`
                          : webhookEndpoint}
                      </code>
                      <button
                        type="button"
                        onClick={() =>
                          navigator.clipboard?.writeText(
                            integrations.metaPublicWebhookUrl
                              ? `${String(integrations.metaPublicWebhookUrl).replace(/\/$/, "")}/api/webhooks/meta`
                              : webhookEndpoint
                          )
                        }
                        className="px-3 py-2 bg-slate-900 text-white rounded-lg font-semibold flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" /> Copiar
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <label className="text-xs font-semibold text-slate-600">Token de Acceso Permanente (System User Token)</label>
                      <input
                        type="password"
                        value={String(integrations.metaAccessToken || "")}
                        onChange={(e) => setIntegrations({ ...integrations, metaAccessToken: e.target.value })}
                        placeholder="EAAG..."
                        className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600">WhatsApp Phone Number ID</label>
                      <input
                        value={String(integrations.metaPhoneNumberId || "")}
                        onChange={(e) => setIntegrations({ ...integrations, metaPhoneNumberId: e.target.value })}
                        placeholder="1092837465..."
                        className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600">WhatsApp Business Account ID (WABA)</label>
                      <input
                        value={String(integrations.metaWabaId || "")}
                        onChange={(e) => setIntegrations({ ...integrations, metaWabaId: e.target.value })}
                        className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600">Verify Token del Webhook</label>
                      <input
                        value={String(integrations.metaVerifyToken || "")}
                        onChange={(e) => setIntegrations({ ...integrations, metaVerifyToken: e.target.value })}
                        className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600">App Secret (verificación HMAC-SHA256)</label>
                      <input
                        type="password"
                        value={String(integrations.metaAppSecret || "")}
                        onChange={(e) => setIntegrations({ ...integrations, metaAppSecret: e.target.value })}
                        className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600">URL Pública HTTPS (Dominio del CRM)</label>
                      <input
                        value={String(integrations.metaPublicWebhookUrl || "")}
                        onChange={(e) => setIntegrations({ ...integrations, metaPublicWebhookUrl: e.target.value })}
                        placeholder="https://impulsa-crm.com"
                        className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600">Meta Ad Account ID (Opcional · Lead Ads)</label>
                      <input
                        value={String(integrations.metaAdAccountId || "")}
                        onChange={(e) => setIntegrations({ ...integrations, metaAdAccountId: e.target.value })}
                        placeholder="act_123456789"
                        className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                      />
                    </div>
                  </div>

                  {/* Manual Messenger & Instagram Direct IDs */}
                  <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-4">
                    <div>
                      <h3 className="text-sm font-bold text-[#22115d]">
                        Facebook Messenger e Instagram Direct (IDs y Token de Página)
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Estos valores se completan solos al usar «Conectar con Meta (1 clic)». Solo edítalos si necesitas conectar una Página manualmente.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-semibold text-slate-700">Facebook Page ID (Messenger y Lead Ads)</label>
                        <input
                          value={String(integrations.metaPageId || "")}
                          onChange={(e) => setIntegrations({ ...integrations, metaPageId: e.target.value })}
                          placeholder="109876543210987"
                          className="w-full mt-1 px-3 py-2 bg-white border border-indigo-200 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-700">
                          Instagram Business Account ID (se detecta solo al verificar)
                        </label>
                        <input
                          value={String(integrations.metaIgAccountId || "")}
                          onChange={(e) => setIntegrations({ ...integrations, metaIgAccountId: e.target.value })}
                          placeholder="17841400..."
                          className="w-full mt-1 px-3 py-2 bg-white border border-indigo-200 rounded-xl"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="text-xs font-semibold text-slate-700">
                          Token de Página para Messenger / Instagram
                        </label>
                        <input
                          type="password"
                          value={String(integrations.metaPageAccessToken || "")}
                          onChange={(e) => setIntegrations({ ...integrations, metaPageAccessToken: e.target.value })}
                          placeholder="EAAG..."
                          className="w-full mt-1 px-3 py-2 bg-white border border-indigo-200 rounded-xl"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: AI AGENT */}
        {tab === "ai" && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">Configuración del Agente de IA y Base de Conocimiento</h2>
                <p className="text-xs text-slate-500">
                  Conecta tu llave de Gemini (recomendado: <code>gemini-flash-lite-latest</code> con respaldo automático entre modelos).
                </p>
              </div>
              <button
                type="button"
                disabled={testing}
                onClick={async () => {
                  setTesting(true);
                  setStatusMsg("");
                  try {
                    await fetch("/api/settings", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ integrations }),
                    });
                    const r = await fetch("/api/ai", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "test" }),
                    });
                    const d = await r.json();
                    setStatusMsg(d.ok ? `✅ ${d.message}` : `❌ ${d.error}`);
                  } finally {
                    setTesting(false);
                  }
                }}
                className="px-3.5 py-2 text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white rounded-xl"
              >
                Probar Conexión IA (Gemini)
              </button>
            </div>

            {/* Global Manual vs Automatic AI Mode */}
            <div
              className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                integrations.aiGlobalPaused
                  ? "bg-amber-50 border-amber-300"
                  : "bg-emerald-50/70 border-emerald-200"
              }`}
            >
              <div>
                <div className="font-bold text-slate-900 text-sm">
                  {integrations.aiGlobalPaused
                    ? "✋ Modo Actual: Respuesta 100% Manual (IA automática apagada para todo)"
                    : "🤖 Modo Actual: Respuesta Automática con IA Activa (24/7)"}
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
                  {integrations.aiGlobalPaused
                    ? "Los mensajes, audios y fotos siguen entrando a tu Bandeja, pero el bot NO responde solo. Tú respondes manualmente o usando «Sugerencia IA (Borrador)»."
                    : "El Agente IA responde automáticamente textos, notas de voz y fotos de productos o consultas (y se pausa solo cuando detecta intención de compra o pausas un chat individual)."}
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const nextPaused = !Boolean(integrations.aiGlobalPaused);
                  setIntegrations({ ...integrations, aiGlobalPaused: nextPaused });
                  const res = await fetch("/api/settings", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ integrations: { aiGlobalPaused: nextPaused } }),
                  });
                  if (res.ok) {
                    setStatusMsg(
                      nextPaused
                        ? "✅ Activado Modo Manual Total: la IA no responderá automáticamente ningún chat."
                        : "✅ Activada IA Automática 24/7."
                    );
                  }
                }}
                className={`px-4 py-2 text-xs font-bold rounded-xl shrink-0 ${
                  integrations.aiGlobalPaused
                    ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                    : "bg-amber-600 hover:bg-amber-700 text-white"
                }`}
              >
                {integrations.aiGlobalPaused
                  ? "Activar IA Automática"
                  : "Cambiar a Respuesta Manual Total"}
              </button>
            </div>

            {/* AI Only for New Clients Toggle */}
            <div
              className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                integrations.aiOnlyNewClients
                  ? "bg-sky-50 border-sky-300"
                  : "bg-slate-50 border-slate-200"
              }`}
            >
              <div>
                <div className="font-bold text-slate-900 text-sm">
                  {integrations.aiOnlyNewClients
                    ? "🆕 Alcance IA: Solo Clientes Nuevos (etapa Nuevo Lead)"
                    : "🌐 Alcance IA: Todos los Clientes Comerciales"}
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
                  {integrations.aiOnlyNewClients
                    ? "La IA solo saluda y atiende automáticamente a prospectos NUEVOS. A clientes existentes (ya contactados/cotizados/ganados) y a compañeros/agentes NO les contesta sola."
                    : "La IA responde a todos los clientes comerciales (siempre excluye automáticamente a contactos marcados como Compañero/Agente o Proveedor)."}
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const nextVal = !Boolean(integrations.aiOnlyNewClients);
                  setIntegrations({ ...integrations, aiOnlyNewClients: nextVal });
                  const res = await fetch("/api/settings", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ integrations: { aiOnlyNewClients: nextVal } }),
                  });
                  if (res.ok) {
                    setStatusMsg(
                      nextVal
                        ? "✅ Activado: la IA ahora responderá ÚNICAMENTE a clientes nuevos (etapa Nuevo Lead)."
                        : "✅ IA configurada para atender a todos los clientes comerciales."
                    );
                  }
                }}
                className={`px-4 py-2 text-xs font-bold rounded-xl shrink-0 ${
                  integrations.aiOnlyNewClients
                    ? "bg-[#0070C0] hover:bg-[#005a9e] text-white"
                    : "bg-slate-900 hover:bg-slate-800 text-white"
                }`}
              >
                {integrations.aiOnlyNewClients
                  ? "Cambiar a Todos los Clientes"
                  : "Restringir Solo a Clientes Nuevos"}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-600">Proveedor IA</label>
                <select
                  value={String(integrations.aiProvider || "gemini")}
                  onChange={(e) => setIntegrations({ ...integrations, aiProvider: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl bg-white"
                >
                  <option value="gemini">Google Gemini API</option>
                  <option value="openrouter">OpenRouter (1 llave · Multi-modelo)</option>
                  <option value="openai">OpenAI (GPT)</option>
                  <option value="local">Solo Motor Local (sin API Key)</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Modelo</label>
                <input
                  value={String(integrations.aiModel || "gemini-2.5-flash")}
                  onChange={(e) => setIntegrations({ ...integrations, aiModel: e.target.value })}
                  placeholder="gemini-2.5-flash o google/gemini-2.5-flash"
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">API Key</label>
                <input
                  type="password"
                  value={String(integrations.aiApiKey || "")}
                  onChange={(e) => setIntegrations({ ...integrations, aiApiKey: e.target.value })}
                  placeholder="AIza... / sk-... / sk-or-..."
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-600">
                  Instrucciones / Personalidad del Agente (Nombre y Saludo de Bienvenida)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const currentPrompt = String(integrations.aiSystemPrompt || "").trim();
                    if (
                      currentPrompt &&
                      !window.confirm(
                        "¿Deseas reemplazar tus instrucciones actuales por la plantilla recomendada de nombre y saludo?"
                      )
                    ) {
                      return;
                    }
                    const empresaLabel = String(company.brandName || "nuestra empresa").trim() || "nuestra empresa";
                    const template = [
                      `Nombre: Sofía`,
                      `Saludo inicial: ¡Hola! 👋 Bienvenido a ${empresaLabel}. Soy Sofía, tu asistente virtual. ¿En qué producto, servicio o cotización te puedo ayudar hoy?`,
                      ``,
                      `Eres Sofía, la asistente virtual amable y profesional de ${empresaLabel}.`,
                      `- Saluda siempre con calidez a los clientes nuevos usando el saludo inicial de arriba.`,
                      `- Pregunta qué necesitan, comparte precios y horarios reales de la base de datos y ofrece preparar una cotización o conectarlos con un asesor humano cuando estén listos para comprar.`,
                      `- Responde en mensajes cortos, claros y naturales en español.`,
                    ].join("\n");
                    setIntegrations({ ...integrations, aiSystemPrompt: template });
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-[#1E1046] border border-indigo-200 text-[11px] font-bold transition"
                >
                  ✨ Insertar plantilla de nombre y saludo
                </button>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Las líneas <code>Nombre:</code> y <code>Saludo inicial:</code> funcionan tanto con API Key (Gemini / OpenAI / OpenRouter) como en modo <strong>IA Local</strong>. Para respuestas conversacionales completas en cada chat, pega tu API Key arriba.
              </p>
              <textarea
                rows={7}
                value={String(integrations.aiSystemPrompt || "")}
                onChange={(e) => setIntegrations({ ...integrations, aiSystemPrompt: e.target.value })}
                placeholder="Ej.&#10;Nombre: Sofía&#10;Saludo inicial: ¡Hola! 👋 Bienvenido a [Tu Empresa]. Soy Sofía, tu asistente virtual. ¿En qué te podemos ayudar hoy?&#10;&#10;Eres Sofía, asesora virtual amable y clara..."
                className="w-full mt-1.5 px-3 py-2 text-xs border border-slate-200 rounded-xl"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Base de Conocimiento del Negocio (políticas, tiempos, pagos)</label>
              <textarea
                rows={5}
                value={String(integrations.aiKnowledgeBase || "")}
                onChange={(e) => setIntegrations({ ...integrations, aiKnowledgeBase: e.target.value })}
                placeholder="Ej. Horario: Lunes a Viernes 8:00 a.m. - 5:00 p.m. · Ubicación: ... · Métodos de pago: SINPE Móvil, transferencia bancaria y tarjeta · Envíos: ..."
                className="w-full mt-1 px-3 py-2 text-xs border border-slate-200 rounded-xl"
              />
            </div>

            <div className="pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Plantilla WhatsApp cuando SÍ reconoce foto de producto
                </label>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Variables: <code>{"{{modelo}}"}</code>, <code>{"{{sku}}"}</code>, <code>{"{{precio}}"}</code>, <code>{"{{tallas}}"}</code>, <code>{"{{enlace}}"}</code>, <code>{"{{alternativa}}"}</code>
                </p>
                <textarea
                  rows={4}
                  value={String(integrations.visionFoundTemplate || "")}
                  onChange={(e) => setIntegrations({ ...integrations, visionFoundTemplate: e.target.value })}
                  placeholder="Déjalo vacío para usar el formato automático o escribe tu propio mensaje personalizado..."
                  className="w-full mt-1 px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Plantilla WhatsApp cuando NO encuentra foto exacta
                </label>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Variable disponible: <code>{"{{resumen}}"}</code> (lo que vio la IA en la foto)
                </p>
                <textarea
                  rows={4}
                  value={String(integrations.visionFallbackTemplate || "")}
                  onChange={(e) => setIntegrations({ ...integrations, visionFallbackTemplate: e.target.value })}
                  placeholder="Ej. ¡Hola! Recibimos tu foto. Déjame revisarte en bodega y ya un asesor te confirma tallas y precio..."
                  className="w-full mt-1 px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: BACKUP & CLOUD */}
        {tab === "backup" && (
          <div className="space-y-4 text-sm">
            <h2 className="text-base font-bold text-slate-900">Respaldos y Protección de Datos (Nube PostgreSQL + JSON + Correo Semanal)</h2>

            {/* Cloud Snapshots Box (Persisted directly in PostgreSQL — works even without SMTP) */}
            <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="text-xs text-indigo-950 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <Cloud className="w-4 h-4 text-[#0070C0]" />
                    Respaldos Guardados en la Nube ({cloudSnapshots.length} puntos de restauración · 25 tablas)
                  </div>
                  <p className="text-indigo-900/80">
                    Guarda instantáneas completas de tu empresa directamente en la nube de PostgreSQL (clientes, chats, proformas, abonos, catálogo, citas, llamadas VoIP, campañas, ciclo 1-7-90 y conexiones) sin depender de SMTP. Se conservan las últimas 12 copias.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={testing}
                    onClick={async () => {
                      setTesting(true);
                      setStatusMsg("");
                      try {
                        const res = await fetch("/api/backup", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ action: "save_cloud_snapshot", full: false }),
                        });
                        const data = await res.json();
                        setStatusMsg(res.ok ? data.message : `❌ ${data.error}`);
                        if (res.ok) await loadCloudSnapshots();
                      } finally {
                        setTesting(false);
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#0070C0] hover:bg-[#005a9e] text-white text-xs font-bold rounded-xl disabled:opacity-50"
                  >
                    <Cloud className="w-4 h-4" /> Guardar en la Nube Ahora
                  </button>
                  {userRole === "SUPERADMIN" && (
                    <button
                      type="button"
                      disabled={testing}
                      onClick={async () => {
                        setTesting(true);
                        setStatusMsg("");
                        try {
                          const res = await fetch("/api/backup", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ action: "save_cloud_snapshot", full: true }),
                          });
                          const data = await res.json();
                          setStatusMsg(res.ok ? data.message : `❌ ${data.error}`);
                          if (res.ok) await loadCloudSnapshots();
                        } finally {
                          setTesting(false);
                        }
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#140A33] hover:bg-indigo-950 text-white text-xs font-bold rounded-xl disabled:opacity-50"
                    >
                      🌐 Respaldo Maestro (Todas)
                    </button>
                  )}
                </div>
              </div>

              {cloudSnapshots.length > 0 ? (
                <div className="bg-white rounded-xl border border-indigo-100 divide-y divide-slate-100">
                  {cloudSnapshots.map((snap) => (
                    <div key={snap.id} className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-slate-900">{snap.label}</span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              snap.trigger.startsWith("CRON")
                                ? "bg-indigo-100 text-indigo-800"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {snap.trigger.startsWith("CRON") ? "🤖 Semanal" : "👆 Manual"}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500">{snap.sizeKb} KB</span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {new Date(snap.createdAt).toLocaleString("es-CR", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}{" "}
                          · 👥 {snap.counts.clients ?? 0} contactos · 💬 {snap.counts.conversations ?? 0} chats · 📄{" "}
                          {snap.counts.quotes ?? 0} proformas · 📦 {snap.counts.products ?? 0} productos
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <a
                          href={`/api/backup?downloadId=${encodeURIComponent(snap.id)}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px]"
                        >
                          <Download className="w-3.5 h-3.5" /> Descargar
                        </a>
                        <button
                          type="button"
                          disabled={testing}
                          onClick={async () => {
                            if (
                              !confirm(
                                `¿Restaurar el respaldo en la nube "${snap.label}" del ${new Date(
                                  snap.createdAt
                                ).toLocaleString("es-CR")}?`
                              )
                            ) {
                              return;
                            }
                            setTesting(true);
                            setStatusMsg("");
                            try {
                              const r = await fetch("/api/backup", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  action: "restore_cloud_snapshot",
                                  snapshotId: snap.id,
                                }),
                              });
                              const d = await r.json();
                              setStatusMsg(r.ok ? d.message : `❌ ${d.error}`);
                              if (r.ok) await load();
                            } finally {
                              setTesting(false);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-[11px]"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Restaurar
                        </button>
                        <button
                          type="button"
                          disabled={testing}
                          onClick={async () => {
                            if (!confirm(`¿Eliminar el respaldo "${snap.label}" de la nube?`)) return;
                            const r = await fetch(`/api/backup?id=${encodeURIComponent(snap.id)}`, {
                              method: "DELETE",
                            });
                            if (r.ok) {
                              setStatusMsg(`🗑️ Respaldo "${snap.label}" eliminado.`);
                              await loadCloudSnapshots();
                            }
                          }}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                          title="Eliminar copia"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-[11px] text-indigo-800/80 bg-white/70 rounded-xl px-3.5 py-2.5 border border-indigo-100">
                  Aún no hay respaldos guardados en la nube para esta empresa. Haz clic en <strong>«Guardar en la Nube Ahora»</strong> para crear tu primer punto de restauración.
                </div>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="text-xs text-emerald-950 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  Respaldo Automático Semanal Activo (Domingos 2:00 AM Costa Rica)
                </div>
                <p className="text-emerald-900/80">
                  Cada domingo el sistema guarda automáticamente una instantánea en la nube PostgreSQL y además envía copia JSON al correo corporativo si tienes SMTP activo.
                </p>
              </div>
              <button
                type="button"
                disabled={testing}
                onClick={async () => {
                  setTesting(true);
                  setStatusMsg("");
                  try {
                    const res = await fetch("/api/backup", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "email_now", full: true }),
                    });
                    const data = await res.json();
                    setStatusMsg(res.ok ? `✅ ${data.message}` : `❌ ${data.error}`);
                  } finally {
                    setTesting(false);
                  }
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl shrink-0"
              >
                <Mail className="w-4 h-4" /> Enviar respaldo por correo ahora
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <h3 className="font-bold text-slate-800 flex items-center gap-2">
                  <Download className="w-4 h-4 text-[#0070C0]" /> 1. Exportar Respaldo Completo (JSON)
                </h3>
                <p className="text-xs text-slate-600">
                  Descarga un archivo JSON con{" "}
                  <strong>
                    {userRole === "SUPERADMIN"
                      ? "empresas, usuarios, clientes, conversaciones, proformas PDF, catálogo, campañas, ciclo 1-7-90, horarios, correos y llaves"
                      : "clientes, conversaciones, proformas PDF, catálogo, campañas, ciclo 1-7-90, horarios, correos y configuración de tu empresa"}
                  </strong>{" "}
                  para guardarlo en Drive o restaurarlo en cualquier momento.
                </p>
                <div className="flex flex-wrap gap-2">
                  {userRole === "SUPERADMIN" ? (
                    <>
                      <a
                        href="/api/backup?full=1"
                        className="btn-brand inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl"
                      >
                        <Download className="w-4 h-4" /> Descargar Migración Completa (JSON)
                      </a>
                      <a
                        href="/api/backup"
                        className="inline-flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-xl hover:bg-slate-100"
                      >
                        Solo empresa actual
                      </a>
                    </>
                  ) : (
                    <a
                      href="/api/backup"
                      className="btn-brand inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl"
                    >
                      <Download className="w-4 h-4" /> Descargar Respaldo de mi Empresa (JSON)
                    </a>
                  )}
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-sky-50 border border-sky-200 space-y-3">
                <h3 className="font-bold text-sky-900 flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-[#0070C0]" /> 2. Restaurar Respaldo JSON
                </h3>
                <p className="text-xs text-sky-900/80">
                  Sube un archivo de respaldo <code>.json</code> para restaurar al instante clientes, chats, proformas, campañas y configuración (cada empresa solo puede restaurar su propio espacio).
                </p>
                <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#0070C0] hover:bg-[#005a9e] text-white text-xs font-bold rounded-xl cursor-pointer">
                  Subir archivo de respaldo JSON
                  <input
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setTesting(true);
                      setStatusMsg("");
                      try {
                        const text = await file.text();
                        const res = await fetch("/api/backup", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: text,
                        });
                        const data = await res.json();
                        setStatusMsg(
                          res.ok
                            ? `✅ ${data.message} (${JSON.stringify(data.counts)})`
                            : `❌ ${data.error}`
                        );
                        if (res.ok) await load();
                      } finally {
                        setTesting(false);
                        e.target.value = "";
                      }
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-rose-50/70 border border-rose-200 space-y-3">
              <h3 className="font-bold text-rose-950 flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-rose-600" /> 3. Limpieza de Datos de Prueba (Dejar solo Correos)
              </h3>
              <p className="text-xs text-rose-900/80">
                Elimina chats de prueba (WhatsApp / Meta / simulaciones) y los artículos demo del catálogo.{" "}
                <strong>Tus mensajes de correo corporativo, proformas, clientes, horarios y conexiones NO se borran.</strong>
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={testing}
                  onClick={async () => {
                    if (
                      !confirm(
                        "¿Eliminar TODOS los chats de prueba (dejando solo correos) y vaciar los artículos del catálogo?\n\nTus correos corporativos, proformas, clientes, horarios y llaves seguirán intactos."
                      )
                    ) {
                      return;
                    }
                    setTesting(true);
                    setStatusMsg("");
                    try {
                      const res = await fetch("/api/cleanup", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          clearNonEmailConversations: true,
                          clearProducts: true,
                        }),
                      });
                      const data = await res.json();
                      setStatusMsg(res.ok ? `✅ ${data.message}` : `❌ ${data.error}`);
                    } finally {
                      setTesting(false);
                    }
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl"
                >
                  <Trash2 className="w-4 h-4" /> Limpiar chats de prueba + catálogo (dejar solo correos)
                </button>
                <button
                  type="button"
                  disabled={testing}
                  onClick={async () => {
                    if (!confirm("¿Eliminar solo los chats que NO son de correo (WhatsApp/pruebas)?")) return;
                    setTesting(true);
                    setStatusMsg("");
                    try {
                      const res = await fetch("/api/cleanup", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ clearNonEmailConversations: true }),
                      });
                      const data = await res.json();
                      setStatusMsg(res.ok ? `✅ ${data.message}` : `❌ ${data.error}`);
                    } finally {
                      setTesting(false);
                    }
                  }}
                  className="inline-flex items-center gap-2 px-3 py-2 bg-white border border-rose-200 text-rose-800 text-xs font-semibold rounded-xl hover:bg-rose-100/60"
                >
                  Solo chats de prueba
                </button>
                <button
                  type="button"
                  disabled={testing}
                  onClick={async () => {
                    if (!confirm("¿Vaciar todos los artículos del Catálogo e Inventario?")) return;
                    setTesting(true);
                    setStatusMsg("");
                    try {
                      const res = await fetch("/api/cleanup", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ clearProducts: true }),
                      });
                      const data = await res.json();
                      setStatusMsg(res.ok ? `✅ ${data.message}` : `❌ ${data.error}`);
                    } finally {
                      setTesting(false);
                    }
                  }}
                  className="inline-flex items-center gap-2 px-3 py-2 bg-white border border-rose-200 text-rose-800 text-xs font-semibold rounded-xl hover:bg-rose-100/60"
                >
                  Solo vaciar catálogo
                </button>
                <button
                  type="button"
                  disabled={testing}
                  onClick={async () => {
                    if (
                      !confirm(
                        "¿Dejar el Tablero en CERO (borrar proformas de prueba, clientes demo sin correo, tareas demo y marcar correos como leídos)?\n\nTus mensajes de correo corporativo, horarios y conexiones de WhatsApp/IA seguirán intactos."
                      )
                    ) {
                      return;
                    }
                    setTesting(true);
                    setStatusMsg("");
                    try {
                      const res = await fetch("/api/cleanup", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ clearDemoBoard: true }),
                      });
                      const data = await res.json();
                      setStatusMsg(res.ok ? `✅ ${data.message}` : `❌ ${data.error}`);
                    } finally {
                      setTesting(false);
                    }
                  }}
                  className="inline-flex items-center gap-2 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl"
                >
                  <Trash2 className="w-4 h-4" /> Dejar Tablero en Cero (proformas, clientes y tareas demo)
                </button>
                <button
                  type="button"
                  disabled={testing}
                  onClick={async () => {
                    if (
                      !confirm(
                        "¿Vaciar todas las tarjetas de Ventas · Kanban (contactos)?\n\nTus mensajes de correo en Conversaciones, horarios y conexiones NO se borran."
                      )
                    ) {
                      return;
                    }
                    setTesting(true);
                    setStatusMsg("");
                    try {
                      const res = await fetch("/api/cleanup", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ clearKanbanClients: true }),
                      });
                      const data = await res.json();
                      setStatusMsg(res.ok ? `✅ ${data.message}` : `❌ ${data.error}`);
                    } finally {
                      setTesting(false);
                    }
                  }}
                  className="inline-flex items-center gap-2 px-3 py-2 bg-white border border-rose-200 text-rose-800 text-xs font-semibold rounded-xl hover:bg-rose-100/60"
                >
                  <Trash2 className="w-4 h-4" /> Limpiar Ventas Kanban
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: TEAM & SELLERS */}
        {tab === "team" && (
          <TeamTab
            brandName={String(company.brandName || "tu Empresa")}
            teamOwner={teamOwner}
            canManageTeam={canManageTeam}
            teamMembers={teamMembers}
            newSeller={newSeller}
            setNewSeller={setNewSeller}
            testing={testing}
            setTesting={setTesting}
            setStatusMsg={setStatusMsg}
            loadTeam={loadTeam}
          />
        )}

        {/* TAB 7: SUPERADMIN SAAS COMPANIES CONTROL PANEL */}
        {tab === "admin" && userRole === "SUPERADMIN" && (
          <AdminCompaniesTab
            adminCompanies={adminCompanies}
            loadAdminCompanies={loadAdminCompanies}
            setStatusMsg={setStatusMsg}
          />
        )}

        {/* TAB VANGUARDIA: TIENDA WEB, AGENDA PUBLICA, ROUND-ROBIN, VOICE IA, API/ODOO, FE 4.4 & AUDIT */}
        {tab === "vanguardia" && (
          <VanguardHubPanel
            workspaceId={String(company.id || "default")}
            company={company}
            setCompany={setCompany}
            integrations={integrations}
            setIntegrations={setIntegrations}
            onStatus={(msg) => setStatusMsg(msg)}
          />
        )}

        {tab !== "backup" && tab !== "email" && tab !== "team" && tab !== "admin" && (
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            {tab === "company" && (
              <button
                type="button"
                onClick={openProformaPreview}
                disabled={previewLoading}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold rounded-xl border border-[#0070C0]/30 bg-sky-50 hover:bg-sky-100 text-[#0070C0] transition disabled:opacity-60"
              >
                <Eye className="w-4 h-4" />
                {previewLoading ? "Generando vista previa..." : "Vista previa machote PDF"}
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-bold bg-[#0070C0] hover:bg-[#005a9e] text-white rounded-xl shadow-sm"
            >
              {saving ? (
                "Guardando..."
              ) : (
                <>
                  <Save className="w-4 h-4" /> Guardar Configuración
                </>
              )}
            </button>
          </div>
        )}
      </form>

      {/* Proforma PDF Template Preview Modal (Instant HTML Sheet + Real PDF Actions) */}
      {previewModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={closeProformaPreview}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Vista previa del machote de Factura Proforma PDF
                </h3>
                <p className="text-[11px] text-slate-500">
                  Refleja en vivo tu logotipo, datos fiscales, cuentas bancarias, SINPE y pie de página actuales.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={previewLoading}
                  onClick={() => handleRealPreviewPdf("open")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 disabled:opacity-60"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  {previewLoading ? "Generando..." : "Abrir PDF real"}
                </button>
                <button
                  type="button"
                  disabled={previewLoading}
                  onClick={() => handleRealPreviewPdf("download")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0070C0] hover:bg-[#005a9e] text-xs font-bold text-white disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5" /> Descargar PDF real
                </button>
                <button
                  type="button"
                  onClick={closeProformaPreview}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/80"
                  title="Cerrar"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Paper Sheet Visual Preview matching generateProformaPdf */}
            <div className="flex-1 overflow-y-auto bg-slate-200/80 p-4 sm:p-6">
              <div className="mx-auto max-w-[720px] bg-white text-slate-900 shadow-lg rounded-sm border border-slate-200 p-7 sm:p-9 space-y-5 text-xs">
                {/* Header: Logo left + Factura Proforma right */}
                <div className="flex items-start justify-between gap-4 pb-3 border-b-2 border-[#0070C0]">
                  <div className="min-w-0">
                    {String(company.logoPath || "").trim() ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={String(company.logoPath)}
                        alt={String(company.brandName || "Logo")}
                        className="h-11 max-w-[195px] object-contain"
                      />
                    ) : (
                      <div className="text-xl font-extrabold text-[#0070C0] tracking-tight">
                        {String(company.brandName || "TU EMPRESA")}
                      </div>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xl font-bold text-slate-500">Factura Proforma</div>
                  </div>
                </div>

                {/* Company info left + Meta box right */}
                <div className="flex flex-col sm:flex-row justify-between gap-4">
                  <div className="space-y-0.5 text-[11px] text-slate-600">
                    <div className="text-xs font-bold text-slate-900">
                      {String(company.companyName || company.brandName || "Razón Social")}
                    </div>
                    {String(company.taxId || "").trim() && (
                      <div>Cédula Jurídica: {String(company.taxId)}</div>
                    )}
                    {String(company.address || "").trim() && <div>{String(company.address)}</div>}
                    <div className="flex flex-wrap gap-x-3">
                      {String(company.phone || "").trim() && <span>Tel: {String(company.phone)}</span>}
                      {String(company.whatsapp || "").trim() && <span>WA: {String(company.whatsapp)}</span>}
                    </div>
                    {String(company.salesEmail || "").trim() && <div>Ventas: {String(company.salesEmail)}</div>}
                    {String(company.billingEmail || "").trim() && (
                      <div>Facturación: {String(company.billingEmail)}</div>
                    )}
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 min-w-[200px] space-y-1 text-[11px]">
                    <div className="flex justify-between gap-3">
                      <span className="font-bold text-slate-600">PROFORMA N.º:</span>
                      <span className="font-extrabold text-rose-700">
                        #{Number(company.nextQuoteNumber || 1001)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="font-bold text-slate-600">FECHA:</span>
                      <span className="font-semibold text-slate-900">
                        {new Date().toLocaleDateString("es-CR")}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="font-bold text-slate-600">VALIDEZ:</span>
                      <span className="font-semibold text-slate-900">
                        {String(company.defaultValidity || "30 días")}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="font-bold text-slate-600">CONDICIÓN:</span>
                      <span className="font-semibold text-slate-900">
                        {String(company.defaultPaymentTerms || "CONTADO")}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Sample Client Block */}
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-[11px] grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <div>
                    <span className="font-bold text-slate-700">Cliente:</span> Empresa Ejemplo S.A.
                  </div>
                  <div>
                    <span className="font-bold text-slate-700">Contacto:</span> María Fernández
                  </div>
                  <div>
                    <span className="font-bold text-slate-700">Dirección:</span> San José, Costa Rica
                  </div>
                  <div>
                    <span className="font-bold text-slate-700">Asesor:</span>{" "}
                    {String(company.defaultSeller || "Asesor Comercial")}
                  </div>
                </div>

                {/* Sample Items Table */}
                <div className="overflow-hidden rounded-md border border-slate-200">
                  <table className="w-full text-[11px]">
                    <thead className="bg-[#0070C0] text-white">
                      <tr>
                        <th className="py-2 px-2.5 text-center w-12">Cant.</th>
                        <th className="py-2 px-2.5 text-left">Descripción</th>
                        <th className="py-2 px-2.5 text-right w-24">P. Unitario</th>
                        <th className="py-2 px-2.5 text-right w-24">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="bg-white">
                        <td className="py-2.5 px-2.5 text-center font-semibold">2</td>
                        <td className="py-2.5 px-2.5">
                          <div className="font-bold text-slate-900">Servicio / Producto Principal de Muestra</div>
                          <div className="text-[10px] text-slate-500">
                            Descripción de ejemplo para visualizar tipografía y columnas.
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 text-right">
                          {String(company.defaultCurrency || "CRC") === "USD" ? "$120.00" : "₡45,000.00"}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-semibold">
                          {String(company.defaultCurrency || "CRC") === "USD" ? "$240.00" : "₡90,000.00"}
                        </td>
                      </tr>
                      <tr className="bg-[#D9E1F2]/70">
                        <td className="py-2.5 px-2.5 text-center font-semibold">1</td>
                        <td className="py-2.5 px-2.5">
                          <div className="font-bold text-slate-900">Implementación y Acompañamiento</div>
                          <div className="text-[10px] text-slate-600">
                            Configuración inicial y entrega personalizada.
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 text-right">
                          {String(company.defaultCurrency || "CRC") === "USD" ? "$85.00" : "₡28,500.00"}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-semibold">
                          {String(company.defaultCurrency || "CRC") === "USD" ? "$85.00" : "₡28,500.00"}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Totals + Payment Details */}
                <div className="flex flex-col sm:flex-row justify-between gap-4 pt-1">
                  <div className="flex-1 space-y-2 text-[11px]">
                    {String(company.sinpe || "").trim() && (
                      <div className="p-2.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-900">
                        <span className="font-bold">SINPE Móvil:</span> {String(company.sinpe)}
                      </div>
                    )}
                    {bankAccounts.length > 0 && (
                      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                        <div className="font-bold text-slate-800">Cuentas Bancarias:</div>
                        {bankAccounts.map((b, idx) => (
                          <div key={idx} className="text-[10px] text-slate-600">
                            <span className="font-semibold text-slate-800">{b.bank || "Banco"}</span>
                            {b.accountNumber ? ` · Cta: ${b.accountNumber}` : ""}
                            {b.iban ? ` · IBAN: ${b.iban}` : ""}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="w-full sm:w-56 space-y-1 text-[11px] bg-slate-50 border border-slate-200 rounded-lg p-3 self-start">
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal</span>
                      <span>
                        {String(company.defaultCurrency || "CRC") === "USD" ? "$287.61" : "₡104,867.26"}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>IVA (13%)</span>
                      <span>
                        {String(company.defaultCurrency || "CRC") === "USD" ? "$37.39" : "₡13,632.74"}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1.5 border-t border-slate-300 text-sm font-extrabold text-[#0070C0]">
                      <span>TOTAL</span>
                      <span>
                        {String(company.defaultCurrency || "CRC") === "USD" ? "$325.00" : "₡118,500.00"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Blue Footer Banner */}
                <div className="bg-[#0070C0] text-white text-center font-bold text-xs py-2.5 px-4 rounded-sm">
                  {String(company.footerNote || `Gracias por preferir a ${String(company.brandName || "nuestra empresa")}`)}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
