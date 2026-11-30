"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileCode2,
  FileText,
  KeyRound,
  Loader2,
  Mail,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";

interface FiscalConfigView {
  id: string;
  environment: "sandbox" | "production";
  issuerIdType: string;
  issuerLegalId: string;
  issuerLegalName: string;
  issuerCommercial: string;
  issuerActivity: string;
  issuerEmail: string;
  issuerPhone: string;
  province: string;
  canton: string;
  district: string;
  directions: string;
  branch: string;
  terminal: string;
  nextFeNumber: number;
  nextTeNumber: number;
  nextNcNumber: number;
  defaultCabys: string;
  hasCert: boolean;
  certSubject: string;
  certValidTo: string;
  hasAtv: boolean;
  atvUsernameHint: string;
}

interface FiscalDocRow {
  id: string;
  environment: string;
  docType: string;
  clave: string;
  consecutive: string;
  issueDate: string;
  recipientName: string;
  recipientLegalId: string;
  recipientEmail: string;
  currency: string;
  total: number;
  state: string;
  haciendaDetail: string;
  hasReply: boolean;
}

interface LineDraft {
  cabys: string;
  code: string;
  detail: string;
  qty: number;
  unitPrice: number;
  discountPercent: number;
  taxRate: number;
  isService: boolean;
}

export default function FacturacionPage() {
  const [tab, setTab] = useState<"emit" | "history" | "setup">("emit");
  const [config, setConfig] = useState<FiscalConfigView | null>(null);
  const [docs, setDocs] = useState<FiscalDocRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");

  // Emit form
  const [docType, setDocType] = useState<"01" | "04" | "03">("01");
  const [quoteId, setQuoteId] = useState("");
  const [referenceClave, setReferenceClave] = useState("");
  const [referenceReason, setReferenceReason] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientIdType, setRecipientIdType] = useState("01");
  const [recipientLegalId, setRecipientLegalId] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [saleCondition, setSaleCondition] = useState<"01" | "02">("01");
  const [creditDays, setCreditDays] = useState(30);
  const [paymentMethod, setPaymentMethod] = useState("06");
  const [currency, setCurrency] = useState<"CRC" | "USD">("CRC");
  const [exchangeRate, setExchangeRate] = useState(515);
  const [lines, setLines] = useState<LineDraft[]>([
    { cabys: "", code: "", detail: "", qty: 1, unitPrice: 0, discountPercent: 0, taxRate: 13, isService: false },
  ]);

  // CABYS lookup
  const [cabysQuery, setCabysQuery] = useState("");
  const [cabysResults, setCabysResults] = useState<Array<{ codigo: string; descripcion: string; impuesto: number }>>([]);
  const [cabysLoading, setCabysLoading] = useState(false);
  const [cabysTargetIdx, setCabysTargetIdx] = useState<number>(0);

  // Setup credentials (write-only)
  const [certBase64, setCertBase64] = useState("");
  const [certFileName, setCertFileName] = useState("");
  const [certPin, setCertPin] = useState("");
  const [atvUsername, setAtvUsername] = useState("");
  const [atvPassword, setAtvPassword] = useState("");

  const loadAll = async () => {
    setLoading(true);
    try {
      const [cRes, dRes] = await Promise.all([fetch("/api/fe/config"), fetch("/api/fe/documents")]);
      if (cRes.ok) {
        const cd = await cRes.json();
        setConfig(cd.config || null);
      }
      if (dRes.ok) {
        const dd = await dRes.json();
        setDocs(dd.documents || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    const params = new URLSearchParams(window.location.search);
    const qId = params.get("quoteId");
    if (qId) {
      setQuoteId(qId);
      fetch(`/api/quotes?id=${encodeURIComponent(qId)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((qd) => {
          const q = Array.isArray(qd?.quotes) ? qd.quotes.find((x: { id: string }) => x.id === qId) : qd?.quote;
          if (q) {
            setRecipientName(q.clientCompany || q.clientContact || "");
            setRecipientEmail(q.clientEmail || "");
            setCurrency(q.currency === "USD" ? "USD" : "CRC");
            if (Array.isArray(q.items) && q.items.length > 0) {
              setLines(
                q.items.map((it: { title: string; quantity: number; unitPrice: number }) => ({
                  cabys: "",
                  code: "",
                  detail: it.title || "Producto / Servicio",
                  qty: Number(it.quantity) || 1,
                  unitPrice: Number(it.unitPrice) || 0,
                  discountPercent: 0,
                  taxRate: 13,
                  isService: false,
                }))
              );
            }
          }
        })
        .catch(() => {});
    }
  }, []);

  const searchCabys = async () => {
    if (cabysQuery.trim().length < 2) return;
    setCabysLoading(true);
    try {
      const res = await fetch(`/api/fe/cabys?q=${encodeURIComponent(cabysQuery.trim())}`);
      const d = await res.json();
      setCabysResults(d.items || []);
    } finally {
      setCabysLoading(false);
    }
  };

  const totals = lines.reduce(
    (acc, l) => {
      const gross = (Number(l.qty) || 0) * (Number(l.unitPrice) || 0);
      const disc = (gross * (Number(l.discountPercent) || 0)) / 100;
      const net = gross - disc;
      const tax = (net * (Number(l.taxRate) || 0)) / 100;
      return {
        subtotal: acc.subtotal + net,
        discount: acc.discount + disc,
        tax: acc.tax + tax,
        total: acc.total + net + tax,
      };
    },
    { subtotal: 0, discount: 0, tax: 0, total: 0 }
  );

  const handleEmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setToast("");
    try {
      const res = await fetch("/api/fe/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          docType,
          quoteId: quoteId || undefined,
          referenceClave: docType === "03" ? referenceClave : undefined,
          referenceReason: docType === "03" ? referenceReason : undefined,
          recipientName,
          recipientIdType,
          recipientLegalId,
          recipientEmail,
          saleCondition,
          creditDays,
          paymentMethod,
          currency,
          exchangeRate,
          lines,
        }),
      });
      const d = await res.json();
      setToast(res.ok ? d.message : `❌ ${d.error}`);
      if (res.ok) {
        setTab("history");
        loadAll();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setBusy(true);
    setToast("");
    try {
      const res = await fetch("/api/fe/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...config,
          ...(certBase64 ? { certificateBase64: certBase64, certPin } : {}),
          ...(atvUsername && atvPassword ? { atvUsername, atvPassword } : {}),
        }),
      });
      const d = await res.json();
      setToast(res.ok ? d.message : `❌ ${d.error}`);
      if (res.ok) {
        setCertBase64("");
        setCertPin("");
        setAtvPassword("");
        loadAll();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleTestAuth = async () => {
    if (!config) return;
    setBusy(true);
    setToast("");
    try {
      const res = await fetch("/api/fe/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test_auth",
          environment: config.environment,
          atvUsername: atvUsername || undefined,
          atvPassword: atvPassword || undefined,
        }),
      });
      const d = await res.json();
      setToast(res.ok ? d.message : `❌ ${d.error}`);
    } finally {
      setBusy(false);
    }
  };

  const handleConsultDoc = async (id: string) => {
    setBusy(true);
    try {
      const res = await fetch("/api/fe/documents", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action: "consult" }),
      });
      const d = await res.json();
      setToast(res.ok ? d.message : `❌ ${d.error}`);
      if (res.ok) loadAll();
    } finally {
      setBusy(false);
    }
  };

  const handleEmailDoc = async (id: string) => {
    setBusy(true);
    try {
      const res = await fetch("/api/fe/documents", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action: "email" }),
      });
      const d = await res.json();
      setToast(res.ok ? d.message : `❌ ${d.error}`);
    } finally {
      setBusy(false);
    }
  };

  if (loading && !config) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-500 gap-2 text-xs">
        <Loader2 className="w-5 h-5 animate-spin text-indigo-600" /> Cargando Facturación Electrónica CR 4.4...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 uppercase tracking-wider">
            <Receipt className="w-3.5 h-3.5" /> Hacienda Costa Rica v4.4 · Firma XAdES-EPES Nativa
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">
            Facturación Electrónica CR 4.4
          </h1>
          <p className="text-xs text-slate-500">
            Emite Facturas Electrónicas (01), Tiquetes (04) y Notas de Crédito (03) firmados con tu llave .p12 directo ante Hacienda.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`px-3 py-1.5 rounded-xl font-extrabold border ${
              config?.environment === "production"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-amber-50 border-amber-200 text-amber-900"
            }`}
          >
            {config?.environment === "production" ? "🟢 PRODUCCIÓN" : "🧪 PRUEBAS SANDBOX"}
          </span>
          <span
            className={`px-3 py-1.5 rounded-xl font-bold border ${
              config?.hasCert && config?.hasAtv
                ? "bg-sky-50 border-sky-200 text-sky-900"
                : "bg-rose-50 border-rose-200 text-rose-800"
            }`}
          >
            {config?.hasCert && config?.hasAtv ? "🔐 .p12 + ATV Listos" : "⚠️ Falta .p12 o ATV"}
          </span>
        </div>
      </div>

      {toast && (
        <div
          className={`p-3.5 rounded-xl text-xs font-bold border ${
            toast.startsWith("❌")
              ? "bg-rose-50 border-rose-200 text-rose-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-900"
          }`}
        >
          {toast}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 text-xs">
        <button
          type="button"
          onClick={() => setTab("emit")}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-extrabold transition ${
            tab === "emit" ? "bg-[#140A33] text-white" : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Send className="w-4 h-4" /> Emitir Comprobante 4.4
        </button>
        <button
          type="button"
          onClick={() => setTab("history")}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-extrabold transition ${
            tab === "history" ? "bg-[#140A33] text-white" : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <FileText className="w-4 h-4" /> Comprobantes Emitidos ({docs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("setup")}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-extrabold transition ${
            tab === "setup" ? "bg-[#140A33] text-white" : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Settings className="w-4 h-4" /> Configuración Emisor, Llave .p12 y ATV
        </button>
      </div>

      {/* TAB 1: EMIT */}
      {tab === "emit" && (
        <form onSubmit={handleEmit} className="grid lg:grid-cols-12 gap-5 text-xs">
          <div className="lg:col-span-8 space-y-4">
            {/* Document & Recipient */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="font-extrabold text-sm text-slate-900">1. Tipo de Comprobante y Receptor</div>
              <div className="grid sm:grid-cols-3 gap-2.5">
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value as "01" | "04" | "03")}
                  className="px-3 py-2 border border-slate-200 rounded-xl bg-white font-bold"
                >
                  <option value="01">01 · Factura Electrónica</option>
                  <option value="04">04 · Tiquete Electrónico</option>
                  <option value="03">03 · Nota de Crédito</option>
                </select>
                <select
                  value={recipientIdType}
                  onChange={(e) => setRecipientIdType(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
                >
                  <option value="01">01 · Cédula Física</option>
                  <option value="02">02 · Cédula Jurídica</option>
                  <option value="03">03 · DIMEX</option>
                  <option value="04">04 · NITE</option>
                </select>
                <input
                  required={docType !== "04"}
                  placeholder="Cédula / ID receptor"
                  value={recipientLegalId}
                  onChange={(e) => setRecipientLegalId(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-xl"
                />
                <input
                  required
                  placeholder="Nombre o Razón Social del cliente *"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className="sm:col-span-2 px-3 py-2 border border-slate-200 rounded-xl"
                />
                <input
                  type="email"
                  placeholder="Correo para enviar XML/PDF"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>

              {docType === "03" && (
                <div className="grid sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
                  <input
                    required
                    placeholder="Clave de 50 dígitos de la factura a anular *"
                    value={referenceClave}
                    onChange={(e) => setReferenceClave(e.target.value)}
                    className="px-3 py-2 border border-amber-300 bg-amber-50/50 rounded-xl font-mono"
                  />
                  <input
                    required
                    placeholder="Motivo de Nota de Crédito *"
                    value={referenceReason}
                    onChange={(e) => setReferenceReason(e.target.value)}
                    className="px-3 py-2 border border-amber-300 bg-amber-50/50 rounded-xl"
                  />
                </div>
              )}
            </div>

            {/* CABYS Live Search */}
            <div className="bg-sky-50/70 rounded-2xl border border-sky-200 p-4 space-y-2.5">
              <div className="font-extrabold text-sky-950 flex items-center gap-1.5">
                <Search className="w-4 h-4 text-[#0070C0]" /> Buscador Oficial CABYS (Ministerio de Hacienda)
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  placeholder="Busca por producto o código CABYS (ej. uniforme, hotel, hospedaje, 2949001019900)"
                  value={cabysQuery}
                  onChange={(e) => setCabysQuery(e.target.value)}
                  className="flex-1 min-w-[220px] px-3 py-2 rounded-xl bg-white border border-sky-200"
                />
                <button
                  type="button"
                  onClick={searchCabys}
                  disabled={cabysLoading}
                  className="px-4 py-2 rounded-xl bg-[#0070C0] hover:bg-[#005a9e] text-white font-bold"
                >
                  {cabysLoading ? "Buscando..." : "Buscar CABYS"}
                </button>
              </div>
              {cabysResults.length > 0 && (
                <div className="bg-white rounded-xl border border-sky-200 divide-y divide-slate-100 max-h-44 overflow-y-auto">
                  {cabysResults.map((c) => (
                    <button
                      key={c.codigo}
                      type="button"
                      onClick={() => {
                        setLines((prev) =>
                          prev.map((ln, idx) =>
                            idx === cabysTargetIdx
                              ? { ...ln, cabys: c.codigo, taxRate: c.impuesto, detail: ln.detail || c.descripcion.slice(0, 80) }
                              : ln
                          )
                        );
                        setCabysResults([]);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-sky-50 flex items-center justify-between gap-2"
                    >
                      <span className="truncate">
                        <strong className="font-mono text-[#0070C0]">{c.codigo}</strong> · {c.descripcion}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-bold shrink-0">IVA {c.impuesto}%</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Lines */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-sm text-slate-900">2. Líneas de Detalle</span>
                <button
                  type="button"
                  onClick={() =>
                    setLines([
                      ...lines,
                      {
                        cabys: config?.defaultCabys || "",
                        code: "",
                        detail: "",
                        qty: 1,
                        unitPrice: 0,
                        discountPercent: 0,
                        taxRate: 13,
                        isService: false,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-800 font-bold hover:bg-indigo-100"
                >
                  <Plus className="w-3.5 h-3.5" /> Agregar línea
                </button>
              </div>

              <div className="space-y-2.5">
                {lines.map((l, idx) => (
                  <div
                    key={idx}
                    onClick={() => setCabysTargetIdx(idx)}
                    className={`p-3 rounded-xl border space-y-2 ${
                      cabysTargetIdx === idx ? "border-indigo-300 bg-indigo-50/20" : "border-slate-200 bg-slate-50/40"
                    }`}
                  >
                    <div className="grid sm:grid-cols-6 gap-2">
                      <input
                        required
                        placeholder="CABYS (13 dígitos) *"
                        value={l.cabys}
                        onChange={(e) =>
                          setLines(lines.map((x, i) => (i === idx ? { ...x, cabys: e.target.value } : x)))
                        }
                        className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                      />
                      <input
                        required
                        placeholder="Descripción del artículo o servicio *"
                        value={l.detail}
                        onChange={(e) =>
                          setLines(lines.map((x, i) => (i === idx ? { ...x, detail: e.target.value } : x)))
                        }
                        className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                      />
                      <select
                        value={l.isService ? "S" : "B"}
                        onChange={(e) =>
                          setLines(lines.map((x, i) => (i === idx ? { ...x, isService: e.target.value === "S" } : x)))
                        }
                        className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                      >
                        <option value="B">Bien</option>
                        <option value="S">Servicio</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-center">
                      <div>
                        <label className="text-[10px] font-bold text-slate-500">Cantidad</label>
                        <input
                          type="number"
                          min={0.01}
                          step="0.01"
                          value={l.qty}
                          onChange={(e) =>
                            setLines(lines.map((x, i) => (i === idx ? { ...x, qty: Number(e.target.value) } : x)))
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500">Precio Unit. sin IVA</label>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={l.unitPrice}
                          onChange={(e) =>
                            setLines(lines.map((x, i) => (i === idx ? { ...x, unitPrice: Number(e.target.value) } : x)))
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500">Desc. %</label>
                        <input
                          type="number"
                          min={0}
                          max={99}
                          value={l.discountPercent}
                          onChange={(e) =>
                            setLines(
                              lines.map((x, i) => (i === idx ? { ...x, discountPercent: Number(e.target.value) } : x))
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500">Tarifa IVA</label>
                        <select
                          value={l.taxRate}
                          onChange={(e) =>
                            setLines(lines.map((x, i) => (i === idx ? { ...x, taxRate: Number(e.target.value) } : x)))
                          }
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                        >
                          {[13, 8, 4, 2, 1, 0].map((t) => (
                            <option key={t} value={t}>
                              {t}%
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-end justify-end">
                        {lines.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                            className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Totals & Submit */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="font-extrabold text-sm text-slate-900">3. Condición y Totales</div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as "CRC" | "USD")}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                >
                  <option value="CRC">₡ Colones (CRC)</option>
                  <option value="USD">$ Dólares (USD)</option>
                </select>
                {currency === "USD" && (
                  <input
                    type="number"
                    value={exchangeRate}
                    onChange={(e) => setExchangeRate(Number(e.target.value))}
                    placeholder="Tipo cambio"
                    className="px-3 py-2 rounded-xl border border-slate-200"
                  />
                )}
                <select
                  value={saleCondition}
                  onChange={(e) => setSaleCondition(e.target.value as "01" | "02")}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                >
                  <option value="01">Contado</option>
                  <option value="02">Crédito</option>
                </select>
                {saleCondition === "01" ? (
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="06">SINPE Móvil</option>
                    <option value="04">Transferencia</option>
                    <option value="02">Tarjeta</option>
                    <option value="01">Efectivo</option>
                  </select>
                ) : (
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={creditDays}
                    onChange={(e) => setCreditDays(Number(e.target.value))}
                    placeholder="Días crédito"
                    className="px-3 py-2 rounded-xl border border-slate-200"
                  />
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-1.5">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal Neto</span>
                  <span className="font-bold">
                    {currency} {totals.subtotal.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Descuentos</span>
                  <span>
                    -{currency} {totals.discount.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>IVA</span>
                  <span className="font-bold">
                    {currency} {totals.tax.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-base font-black text-slate-900 pt-2 border-t border-slate-200">
                  <span>TOTAL</span>
                  <span>
                    {currency} {totals.total.toFixed(2)}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-xl bg-[#0070C0] hover:bg-[#005a9e] text-white font-extrabold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                {busy ? "Firmando y enviando..." : "Emitir, Firmar y Enviar a Hacienda"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 2: HISTORY */}
      {tab === "history" && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden text-xs">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <span className="font-extrabold text-sm text-slate-900">Comprobantes Emitidos ({docs.length})</span>
            <button
              type="button"
              onClick={loadAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 font-bold hover:bg-slate-50"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Actualizar
            </button>
          </div>
          {docs.length === 0 ? (
            <div className="p-10 text-center text-slate-400">
              Aún no hay comprobantes emitidos en esta empresa.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[10px] uppercase">
                  <tr>
                    <th className="py-3 px-4">Consecutivo / Clave</th>
                    <th className="py-3 px-4">Receptor</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4 text-center">Estado Hacienda</th>
                    <th className="py-3 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {docs.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-extrabold text-slate-900 font-mono">{d.consecutive}</div>
                        <div className="text-[10px] text-slate-400 font-mono truncate max-w-[230px]">{d.clave}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-800">{d.recipientName}</div>
                        <div className="text-[10px] text-slate-500">{d.recipientLegalId || "Sin ID"}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-black text-slate-900">
                        {d.currency} {d.total.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                            d.state === "aceptado"
                              ? "bg-emerald-100 text-emerald-800"
                              : d.state === "rechazado" || d.state === "error"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-900"
                          }`}
                        >
                          {d.state}
                        </span>
                        {d.haciendaDetail && (
                          <div className="text-[10px] text-slate-500 truncate max-w-[180px] mx-auto mt-0.5" title={d.haciendaDetail}>
                            {d.haciendaDetail}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleConsultDoc(d.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold"
                          >
                            <RefreshCw className="w-3 h-3" /> Consultar
                          </button>
                          <a
                            href={`/api/fe/documents?id=${encodeURIComponent(d.id)}&format=pdf`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold"
                          >
                            <Download className="w-3 h-3" /> PDF
                          </a>
                          <a
                            href={`/api/fe/documents?id=${encodeURIComponent(d.id)}&format=xml`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-bold"
                          >
                            <FileCode2 className="w-3 h-3" /> XML
                          </a>
                          {d.hasReply && (
                            <a
                              href={`/api/fe/documents?id=${encodeURIComponent(d.id)}&format=reply`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold"
                            >
                              Respuesta
                            </a>
                          )}
                          {d.recipientEmail && (
                            <button
                              type="button"
                              onClick={() => handleEmailDoc(d.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#0070C0] font-bold"
                            >
                              <Mail className="w-3 h-3" /> Correo
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SETUP */}
      {tab === "setup" && config && (
        <form onSubmit={handleSaveConfig} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-extrabold text-sm text-slate-900">Configuración Fiscal del Emisor (Multiempresa)</h2>
              <p className="text-slate-500">Tu llave .p12 y credenciales ATV se guardan cifradas con AES-256-GCM en servidor.</p>
            </div>
            <select
              value={config.environment}
              onChange={(e) => setConfig({ ...config, environment: e.target.value as "sandbox" | "production" })}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-extrabold"
            >
              <option value="sandbox">🧪 Ambiente: Pruebas (Sandbox)</option>
              <option value="production">🟢 Ambiente: Producción</option>
            </select>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="font-bold text-slate-600">Tipo ID Emisor</label>
              <select
                value={config.issuerIdType}
                onChange={(e) => setConfig({ ...config, issuerIdType: e.target.value })}
                className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="02">02 · Cédula Jurídica</option>
                <option value="01">01 · Cédula Física</option>
                <option value="03">03 · DIMEX</option>
              </select>
            </div>
            <div>
              <label className="font-bold text-slate-600">Cédula Emisor (sin guiones) *</label>
              <input
                required
                value={config.issuerLegalId}
                onChange={(e) => setConfig({ ...config, issuerLegalId: e.target.value })}
                className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl font-mono"
              />
            </div>
            <div>
              <label className="font-bold text-slate-600">Código Actividad Económica *</label>
              <input
                required
                placeholder="Ej. 523202 o 4771.0"
                value={config.issuerActivity}
                onChange={(e) => setConfig({ ...config, issuerActivity: e.target.value })}
                className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-bold text-slate-600">Razón Social / Nombre Legal *</label>
              <input
                required
                value={config.issuerLegalName}
                onChange={(e) => setConfig({ ...config, issuerLegalName: e.target.value })}
                className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="font-bold text-slate-600">Correo Emisor *</label>
              <input
                type="email"
                required
                value={config.issuerEmail}
                onChange={(e) => setConfig({ ...config, issuerEmail: e.target.value })}
                className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="font-bold text-slate-600">Provincia (1-7)</label>
              <input
                value={config.province}
                onChange={(e) => setConfig({ ...config, province: e.target.value })}
                className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="font-bold text-slate-600">Cantón (01-20)</label>
              <input
                value={config.canton}
                onChange={(e) => setConfig({ ...config, canton: e.target.value })}
                className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="font-bold text-slate-600">Distrito (01-99)</label>
              <input
                value={config.district}
                onChange={(e) => setConfig({ ...config, district: e.target.value })}
                className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="font-bold text-slate-600">Otras Señas (Dirección exacta)</label>
              <input
                value={config.directions}
                onChange={(e) => setConfig({ ...config, directions: e.target.value })}
                className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-5 gap-3 pt-3 border-t border-slate-100">
            <div>
              <label className="font-bold text-slate-600">Sucursal (3)</label>
              <input
                value={config.branch}
                onChange={(e) => setConfig({ ...config, branch: e.target.value })}
                className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl font-mono"
              />
            </div>
            <div>
              <label className="font-bold text-slate-600">Terminal (5)</label>
              <input
                value={config.terminal}
                onChange={(e) => setConfig({ ...config, terminal: e.target.value })}
                className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl font-mono"
              />
            </div>
            <div>
              <label className="font-bold text-slate-600">Próx. FE (01)</label>
              <input
                type="number"
                min={1}
                value={config.nextFeNumber}
                onChange={(e) => setConfig({ ...config, nextFeNumber: Number(e.target.value) })}
                className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="font-bold text-slate-600">Próx. TE (04)</label>
              <input
                type="number"
                min={1}
                value={config.nextTeNumber}
                onChange={(e) => setConfig({ ...config, nextTeNumber: Number(e.target.value) })}
                className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="font-bold text-slate-600">Próx. NC (03)</label>
              <input
                type="number"
                min={1}
                value={config.nextNcNumber}
                onChange={(e) => setConfig({ ...config, nextNcNumber: Number(e.target.value) })}
                className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          {/* .p12 + ATV Vault */}
          <div className="grid md:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
            <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-200 space-y-2.5">
              <div className="font-extrabold text-indigo-950 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-indigo-600" /> Llave Criptográfica (.p12) + PIN
              </div>
              {config.hasCert && (
                <div className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Cargado: <strong>{config.certSubject}</strong> (vence {config.certValidTo?.slice(0, 10)})
                  </span>
                </div>
              )}
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-indigo-200 font-bold text-indigo-900 cursor-pointer hover:bg-indigo-100/50">
                <Upload className="w-3.5 h-3.5" />
                {certFileName || "Seleccionar archivo .p12"}
                <input
                  type="file"
                  accept=".p12,.pfx"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setCertFileName(file.name);
                    const reader = new FileReader();
                    reader.onload = () => {
                      const arr = new Uint8Array(reader.result as ArrayBuffer);
                      let bin = "";
                      for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
                      setCertBase64(btoa(bin));
                    };
                    reader.readAsArrayBuffer(file);
                  }}
                />
              </label>
              <input
                type="password"
                placeholder="PIN de 4 dígitos de la llave .p12"
                value={certPin}
                onChange={(e) => setCertPin(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-indigo-200"
              />
            </div>

            <div className="p-4 rounded-2xl bg-sky-50/60 border border-sky-200 space-y-2.5">
              <div className="font-extrabold text-sky-950 flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-[#0070C0]" /> Credenciales API ATV / Tribu-CR
              </div>
              {config.hasAtv && (
                <div className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                  Usuario guardado: <strong>{config.atvUsernameHint}</strong>
                </div>
              )}
              <input
                placeholder="Usuario ATV (ej. cpj-3-101-...@stag.comprobanteselectronicos.go.cr)"
                value={atvUsername}
                onChange={(e) => setAtvUsername(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-sky-200"
              />
              <input
                type="password"
                placeholder="Contraseña ATV"
                value={atvPassword}
                onChange={(e) => setAtvPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-sky-200"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleTestAuth}
                className="px-3.5 py-1.5 rounded-xl bg-white border border-sky-300 text-[#0070C0] font-bold hover:bg-sky-100/50"
              >
                Probar Conexión con Hacienda
              </button>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="px-6 py-2.5 rounded-xl bg-[#140A33] hover:bg-indigo-950 text-white font-extrabold disabled:opacity-50"
            >
              {busy ? "Guardando..." : "Guardar Configuración Fiscal"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
