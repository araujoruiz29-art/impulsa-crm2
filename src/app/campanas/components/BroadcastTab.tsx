"use client";

import React from "react";
import {
  ExternalLink,
  LayoutTemplate,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { CLIENT_STAGES, formatDateCR } from "@/lib/format";
import type { AudienceInfo, CampaignRecord, MetaTemplate } from "../types";

interface BroadcastTabProps {
  launchCampaign: (e: React.FormEvent) => Promise<void>;
  senderInfo: { brandName: string; metaReady: boolean };
  campName: string;
  setCampName: React.Dispatch<React.SetStateAction<string>>;
  audience: AudienceInfo;
  targetStage: string;
  setTargetStage: React.Dispatch<React.SetStateAction<string>>;
  targetTag: string;
  setTargetTag: React.Dispatch<React.SetStateAction<string>>;
  templates: MetaTemplate[];
  tplLoading: boolean;
  loadTemplates: () => Promise<void>;
  selectedTpl: MetaTemplate | null;
  pickCampaignTemplate: (t: MetaTemplate) => void;
  campVars: string[];
  setCampVars: React.Dispatch<React.SetStateAction<string[]>>;
  renderPreview: (tpl: MetaTemplate, vars: string[]) => string;
  sendingCamp: boolean;
  campaigns: CampaignRecord[];
  loadCampaigns: () => Promise<void>;
}

export function BroadcastTab({
  launchCampaign,
  senderInfo,
  campName,
  setCampName,
  audience,
  targetStage,
  setTargetStage,
  targetTag,
  setTargetTag,
  templates,
  tplLoading,
  loadTemplates,
  selectedTpl,
  pickCampaignTemplate,
  campVars,
  setCampVars,
  renderPreview,
  sendingCamp,
  campaigns,
  loadCampaigns,
}: BroadcastTabProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Campaign Builder */}
      <form
        onSubmit={launchCampaign}
        className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5 text-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900">Nueva Campaña WhatsApp</h2>
            <p className="text-xs text-slate-500">
              Envía únicamente plantillas aprobadas por Meta para proteger tu número y mantener
              Calidad GREEN.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full ${
              senderInfo.metaReady
                ? "bg-emerald-100 text-emerald-800"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {senderInfo.metaReady ? "API Oficial Conectada" : "Meta pendiente"}
          </span>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-600">
            Nombre interno de la campaña *
          </label>
          <input
            required
            value={campName}
            onChange={(e) => setCampName(e.target.value)}
            placeholder="Ej. Promo Lanzamiento · Semana 4"
            className="w-full mt-1 px-3 py-2.5 border border-slate-200 rounded-xl"
          />
        </div>

        {/* Audience Filters */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#0070C0]" /> Audiencia destino
            </span>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold text-[#0070C0] bg-sky-100 px-2.5 py-0.5 rounded-full">
                {audience.eligibleCount} contactos elegibles
              </span>
              {audience.skippedOptOut > 0 && (
                <span className="font-semibold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full text-[11px]">
                  🛡️ {audience.skippedOptOut} opt-out excluidos
                </span>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-slate-600">
                Filtrar por Etapa Kanban
              </label>
              <select
                value={targetStage}
                onChange={(e) => setTargetStage(e.target.value)}
                className="w-full mt-1 px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
              >
                <option value="ALL">Todas las etapas</option>
                {CLIENT_STAGES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600">
                Filtrar por Etiqueta (opcional)
              </label>
              <input
                value={targetTag}
                onChange={(e) => setTargetTag(e.target.value)}
                placeholder="Ej. VIP, Cotizado, Nuevo..."
                className="w-full mt-1 px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
              />
            </div>
          </div>
        </div>

        {/* Meta Template Picker */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
              <LayoutTemplate className="w-4 h-4 text-emerald-600" />
              Plantilla aprobada de Meta *
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadTemplates}
                className="text-[11px] font-semibold text-[#0070C0] hover:underline inline-flex items-center gap-1"
              >
                <RefreshCw className={`w-3 h-3 ${tplLoading ? "animate-spin" : ""}`} />
                Refrescar
              </button>
              <a
                href="https://business.facebook.com/wa/manage/message-templates/"
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1"
              >
                Crear en Meta <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {templates.length === 0 ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-2">
              <div className="font-bold">Aún no tienes plantillas propias aprobadas en tu WABA</div>
              <p>
                Para enviar campañas masivas 100% seguras sin riesgo de bloqueo, crea al menos una
                plantilla en español (ej. <em>oferta_semanal</em>, <em>seguimiento_proforma</em> o{" "}
                <em>posventa</em>) en WhatsApp Manager y pulsa <strong>Refrescar</strong>.
              </p>
              <a
                href="https://business.facebook.com/wa/manage/message-templates/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white rounded-lg font-bold"
              >
                Abrir WhatsApp Manager <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {templates.map((t) => (
                <button
                  type="button"
                  key={t.id}
                  onClick={() => pickCampaignTemplate(t)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                    selectedTpl?.id === t.id
                      ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-emerald-50"
                  }`}
                >
                  {t.name} ({t.language})
                </button>
              ))}
            </div>
          )}

          {selectedTpl && selectedTpl.variableCount > 0 && (
            <div className="space-y-2 pt-2">
              <div className="text-[11px] font-semibold text-slate-500">
                Variables dinámicas (usa <code>{"{{contacto}}"}</code> o <code>{"{{empresa}}"}</code>{" "}
                para personalizar por cliente):
              </div>
              {campVars.map((v, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="text-xs font-mono text-slate-500 w-12">{`{{${idx + 1}}}`}</span>
                  <input
                    required
                    value={v}
                    onChange={(e) => {
                      const next = [...campVars];
                      next[idx] = e.target.value;
                      setCampVars(next);
                    }}
                    className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {selectedTpl && (
          <div className="p-4 rounded-2xl bg-[#E7F8EE] border border-emerald-200 space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
              Vista previa personalizada en WhatsApp ({selectedTpl.category})
            </div>
            <div className="bg-white rounded-xl p-3.5 shadow-2xs border border-emerald-100 text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
              {selectedTpl.headerText && (
                <div className="font-bold text-slate-900 mb-1">{selectedTpl.headerText}</div>
              )}
              {renderPreview(selectedTpl, campVars)}
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={sendingCamp || !selectedTpl || audience.eligibleCount === 0}
          className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm rounded-xl shadow-sm flex items-center justify-center gap-2"
        >
          <Send className="w-4 h-4" />
          {sendingCamp
            ? "Enviando campaña segura por API Oficial..."
            : `Enviar Campaña Segura a ${audience.eligibleCount} Contacto(s)`}
        </button>
      </form>

      {/* Right: Campaign History & Protection Summary */}
      <div className="lg:col-span-5 space-y-4">
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 text-xs text-emerald-950 space-y-1.5">
          <div className="font-bold flex items-center gap-1.5 text-emerald-900">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            Protección anti-bloqueo activa
          </div>
          <ul className="list-disc pl-5 space-y-1 text-emerald-900/90">
            <li>
              Envía únicamente mediante tu <strong>API Oficial de Meta</strong> con plantillas
              aprobadas.
            </li>
            <li>
              Excluye automáticamente a clientes que pidieron no recibir mensajes (<em>opt-out</em>
              ).
            </li>
            <li>
              Registra cada envío en el historial de <strong>Conversaciones</strong> para que el
              equipo sepa qué recibió cada cliente.
            </li>
          </ul>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            Historial de Campañas ({campaigns.length})
          </h3>
          <div className="space-y-2.5 max-h-[460px] overflow-y-auto">
            {campaigns.map((c) => (
              <div
                key={c.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900">{c.name}</div>
                    <div className="text-[11px] text-slate-500">
                      Plantilla: <span className="font-mono">{c.templateName}</span> ·{" "}
                      {formatDateCR(c.createdAt)}
                    </div>
                  </div>
                  <button
                    onClick={async () => {
                      if (!confirm("¿Eliminar registro de campaña?")) return;
                      await fetch(`/api/campaigns?id=${c.id}`, { method: "DELETE" });
                      loadCampaigns();
                    }}
                    className="p-1 text-rose-500 hover:bg-rose-50 rounded-lg"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                    ✅ {c.sentCount} enviados
                  </span>
                  {c.failedCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold">
                      ❌ {c.failedCount} fallidos
                    </span>
                  )}
                  {c.skippedOptOut > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 font-semibold">
                      🛡️ {c.skippedOptOut} opt-out
                    </span>
                  )}
                </div>
              </div>
            ))}
            {campaigns.length === 0 && (
              <div className="text-center py-8 text-xs text-slate-400">
                Aún no has enviado campañas masivas.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
