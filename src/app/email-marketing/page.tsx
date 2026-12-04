"use client";

import React, { useEffect, useState } from "react";
import { Mail, Plus, Send, FileText, Trash2, CheckCircle2 } from "lucide-react";
import { formatDateCR } from "@/lib/format";

interface EmailTemplateItem {
  id: string;
  name: string;
  category: string;
  subject: string;
  bodyHtml: string;
  variablesJson: string;
  usageCount: number;
}

interface EmailCampaignItem {
  id: string;
  name: string;
  subject: string;
  targetStage: string;
  targetSegment: string;
  status: string;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  sentAt: string | null;
  createdAt: string;
  template?: { id: string; name: string } | null;
}

export default function EmailMarketingPage() {
  const [templates, setTemplates] = useState<EmailTemplateItem[]>([]);
  const [campaigns, setCampaigns] = useState<EmailCampaignItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");

  const [tplForm, setTplForm] = useState({
    name: "",
    category: "Ventas",
    subject: "Hola {{nombre}}, propuesta para {{empresa}}",
    bodyHtml:
      "<p>Hola {{nombre}},</p><p>Queremos compartirte una propuesta pensada para {{empresa}}.</p><p>Quedo atento,<br/>{{asesor}}</p>",
  });

  const [campForm, setCampForm] = useState({
    name: "",
    templateId: "",
    subject: "",
    bodyHtml: "",
    targetStage: "ALL",
    targetSegment: "ALL",
  });

  const load = async () => {
    setLoading(true);
    const [tRes, cRes] = await Promise.all([
      fetch("/api/email-templates"),
      fetch("/api/email-campaigns"),
    ]);
    const [tData, cData] = await Promise.all([tRes.json(), cRes.json()]);
    setTemplates(tData.templates || []);
    setCampaigns(cData.campaigns || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const createTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/email-templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(tplForm),
    });
    if (res.ok) {
      setTplForm({ ...tplForm, name: "" });
      setNotice("Plantilla de correo guardada.");
      load();
    }
  };

  const deleteTemplate = async (id: string) => {
    if (!confirm("¿Eliminar esta plantilla?")) return;
    await fetch(`/api/email-templates?id=${id}`, { method: "DELETE" });
    load();
  };

  const applyTemplateToCampaign = (tpl: EmailTemplateItem) => {
    setCampForm({
      ...campForm,
      templateId: tpl.id,
      subject: tpl.subject,
      bodyHtml: tpl.bodyHtml,
    });
  };

  const submitCampaign = async (sendNow: boolean) => {
    if (!campForm.name.trim() || !campForm.subject.trim() || !campForm.bodyHtml.trim()) return;
    setSending(true);
    setNotice("");
    const res = await fetch("/api/email-campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...campForm, sendNow }),
    });
    const data = await res.json();
    setSending(false);
    if (res.ok) {
      setCampForm({
        name: "",
        templateId: "",
        subject: "",
        bodyHtml: "",
        targetStage: "ALL",
        targetSegment: "ALL",
      });
      setNotice(
        sendNow
          ? `Campaña enviada a ${data.campaign?.sentCount ?? 0} destinatario(s) con correo registrado.`
          : "Borrador de campaña guardado."
      );
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Mail className="w-6 h-6 text-[#0070C0]" />
          Email Marketing y Plantillas de Correo
        </h1>
        <p className="text-sm text-slate-500">
          Crea plantillas reutilizables con variables dinámicas ({"{{nombre}}"}, {"{{empresa}}"}, {"{{asesor}}"}) y envía campañas segmentadas por etapa o segmento.
        </p>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Templates Builder */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#0070C0]" />
            Plantillas de Correo ({templates.length})
          </h2>

          <form onSubmit={createTemplate} className="space-y-2.5 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={tplForm.name}
                onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })}
                placeholder="Nombre de plantilla (ej. Bienvenida B2B)"
                className="px-3 py-2 border border-slate-200 rounded-xl"
              />
              <select
                value={tplForm.category}
                onChange={(e) => setTplForm({ ...tplForm, category: e.target.value })}
                className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="Ventas">Ventas</option>
                <option value="Seguimiento">Seguimiento</option>
                <option value="Marketing">Marketing</option>
                <option value="Soporte">Soporte</option>
              </select>
            </div>
            <input
              required
              value={tplForm.subject}
              onChange={(e) => setTplForm({ ...tplForm, subject: e.target.value })}
              placeholder="Asunto del correo"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
            <textarea
              required
              rows={4}
              value={tplForm.bodyHtml}
              onChange={(e) => setTplForm({ ...tplForm, bodyHtml: e.target.value })}
              placeholder="Contenido HTML o texto con {{nombre}}, {{empresa}}..."
              className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono text-[11px]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Guardar Plantilla
            </button>
          </form>

          <div className="space-y-2 pt-3 border-t border-slate-100">
            {loading ? (
              <p className="text-xs text-slate-400">Cargando...</p>
            ) : templates.length === 0 ? (
              <p className="text-xs text-slate-400">Sin plantillas guardadas aún.</p>
            ) : (
              templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">
                      {tpl.name}{" "}
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 ml-1">
                        {tpl.category}
                      </span>
                    </div>
                    <div className="text-slate-500 truncate mt-0.5">{tpl.subject}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => applyTemplateToCampaign(tpl)}
                      className="px-2.5 py-1 rounded-lg bg-sky-50 text-[#0070C0] font-semibold hover:bg-sky-100"
                    >
                      Usar
                    </button>
                    <button
                      onClick={() => deleteTemplate(tpl.id)}
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Campaign Composer */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Send className="w-4 h-4 text-[#0070C0]" />
            Nueva Campaña de Email
          </h2>

          <div className="space-y-3 text-xs">
            <input
              value={campForm.name}
              onChange={(e) => setCampForm({ ...campForm, name: e.target.value })}
              placeholder="Nombre de la campaña (ej. Promo Clientes Q2)"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={campForm.targetStage}
                onChange={(e) => setCampForm({ ...campForm, targetStage: e.target.value })}
                className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="ALL">Todas las etapas</option>
                <option value="NUEVO">Solo Nuevos Leads</option>
                <option value="CONTACTADO">Contactados</option>
                <option value="COTIZADO">Proforma Enviada</option>
                <option value="NEGOCIACION">Negociación</option>
                <option value="GANADO">Clientes Ganados</option>
              </select>
              <select
                value={campForm.targetSegment}
                onChange={(e) => setCampForm({ ...campForm, targetSegment: e.target.value })}
                className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="ALL">Todos los segmentos</option>
                <option value="B2B">Solo B2B</option>
                <option value="B2C">Solo B2C</option>
                <option value="PYME">Solo Pyme</option>
                <option value="EMPRESA">Solo Gran Empresa</option>
              </select>
            </div>
            <input
              value={campForm.subject}
              onChange={(e) => setCampForm({ ...campForm, subject: e.target.value })}
              placeholder="Asunto del envío"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
            <textarea
              rows={5}
              value={campForm.bodyHtml}
              onChange={(e) => setCampForm({ ...campForm, bodyHtml: e.target.value })}
              placeholder="Cuerpo del correo (puedes seleccionar una plantilla a la izquierda)"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
            <div className="flex gap-2">
              <button
                type="button"
                disabled={sending}
                onClick={() => submitCampaign(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50"
              >
                Guardar Borrador
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() => submitCampaign(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0070C0] hover:bg-[#005a9c] text-white font-semibold disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                {sending ? "Enviando..." : "Enviar Campaña Ahora"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Campaign History */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
        <h2 className="text-base font-bold text-slate-900">Historial de Campañas de Email</h2>
        {campaigns.length === 0 ? (
          <p className="text-xs text-slate-500">Aún no se han enviado campañas de correo.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Campaña</th>
                  <th className="px-4 py-2.5">Segmento</th>
                  <th className="px-4 py-2.5">Estado</th>
                  <th className="px-4 py-2.5 text-right">Enviados / Total</th>
                  <th className="px-4 py-2.5 text-right">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {campaigns.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{c.name}</div>
                      <div className="text-xs text-slate-500">{c.subject}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      Etapa: {c.targetStage} · Segmento: {c.targetSegment}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 text-xs font-semibold rounded-full ${
                          c.status === "ENVIADA"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-800">
                      {c.sentCount} / {c.totalRecipients}
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-slate-500">
                      {formatDateCR(c.sentAt || c.createdAt)}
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
