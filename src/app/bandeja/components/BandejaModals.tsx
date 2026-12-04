"use client";

import React from "react";
import { ExternalLink, LayoutTemplate, Mic, Send, X } from "lucide-react";
import type { Conv, MetaTemplateOpt, QuickReplyItem } from "../types";

interface BandejaModalsProps {
  activeConv: Conv | null;
  // Simulator modal
  simOpen: boolean;
  setSimOpen: React.Dispatch<React.SetStateAction<boolean>>;
  simForm: {
    channel: string;
    contact: string;
    senderName: string;
    company: string;
    campaign: string;
    body: string;
  };
  setSimForm: React.Dispatch<
    React.SetStateAction<{
      channel: string;
      contact: string;
      senderName: string;
      company: string;
      campaign: string;
      body: string;
    }>
  >;
  runSimulation: (e: React.FormEvent) => Promise<void>;
  // Audio modal
  audioOpen: boolean;
  setAudioOpen: React.Dispatch<React.SetStateAction<boolean>>;
  audioForm: { senderName: string; company: string; contact: string; fallbackTranscript: string };
  setAudioForm: React.Dispatch<
    React.SetStateAction<{
      senderName: string;
      company: string;
      contact: string;
      fallbackTranscript: string;
    }>
  >;
  setAudioFile: React.Dispatch<React.SetStateAction<File | null>>;
  processingAudio: boolean;
  runAudioIngest: (e: React.FormEvent) => Promise<void>;
  // Meta template modal
  tplOpen: boolean;
  setTplOpen: React.Dispatch<React.SetStateAction<boolean>>;
  tplError: string;
  tplLoading: boolean;
  templates: MetaTemplateOpt[];
  selectedTpl: MetaTemplateOpt | null;
  selectTemplateItem: (t: MetaTemplateOpt) => void;
  tplVars: string[];
  setTplVars: React.Dispatch<React.SetStateAction<string[]>>;
  sendingTpl: boolean;
  sendMetaTemplate: (e: React.FormEvent) => Promise<void>;
  renderTemplatePreview: (tpl: MetaTemplateOpt, vars: string[]) => string;
  // Quick replies manager modal
  qrModalOpen: boolean;
  setQrModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  qrEditingId: string | null;
  setQrEditingId: React.Dispatch<React.SetStateAction<string | null>>;
  qrForm: { cmd: string; label: string; text: string };
  setQrForm: React.Dispatch<React.SetStateAction<{ cmd: string; label: string; text: string }>>;
  qrSaving: boolean;
  quickReplyTemplates: QuickReplyItem[];
  handleSaveQuickReply: (e: React.FormEvent) => Promise<void>;
  handleDeleteQuickReply: (id: string) => Promise<void>;
  setReplyText: (val: string) => void;
  setQuickRepliesOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

export function BandejaModals({
  activeConv,
  simOpen,
  setSimOpen,
  simForm,
  setSimForm,
  runSimulation,
  audioOpen,
  setAudioOpen,
  audioForm,
  setAudioForm,
  setAudioFile,
  processingAudio,
  runAudioIngest,
  tplOpen,
  setTplOpen,
  tplError,
  tplLoading,
  templates,
  selectedTpl,
  selectTemplateItem,
  tplVars,
  setTplVars,
  sendingTpl,
  sendMetaTemplate,
  renderTemplatePreview,
  qrModalOpen,
  setQrModalOpen,
  qrEditingId,
  setQrEditingId,
  qrForm,
  setQrForm,
  qrSaving,
  quickReplyTemplates,
  handleSaveQuickReply,
  handleDeleteQuickReply,
  setReplyText,
  setQuickRepliesOpen,
}: BandejaModalsProps) {
  return (
    <>
      {/* Simulator Modal */}
      {simOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Simulador Local de WhatsApp / Meta Lead Ads
              </h2>
              <button onClick={() => setSimOpen(false)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Prueba en tu PC cómo entra un cliente nuevo, se crea en la base de datos y responde
              automáticamente tu Agente de IA o las reglas de Meta Ads.
            </p>
            <form onSubmit={runSimulation} className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Canal</label>
                  <select
                    value={simForm.channel}
                    onChange={(e) => setSimForm({ ...simForm, channel: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="WHATSAPP">WhatsApp Entrante</option>
                    <option value="META_LEAD">Formulario Meta Lead Ads</option>
                    <option value="EMAIL">Correo Entrante</option>
                    <option value="INSTAGRAM">Instagram DM</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Teléfono / Correo</label>
                  <input
                    value={simForm.contact}
                    onChange={(e) => setSimForm({ ...simForm, contact: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Nombre contacto</label>
                  <input
                    value={simForm.senderName}
                    onChange={(e) => setSimForm({ ...simForm, senderName: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Empresa</label>
                  <input
                    value={simForm.company}
                    onChange={(e) => setSimForm({ ...simForm, company: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Mensaje del cliente</label>
                <textarea
                  rows={3}
                  value={simForm.body}
                  onChange={(e) => setSimForm({ ...simForm, body: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl text-xs"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSimOpen(false)}
                  className="px-4 py-2 text-sm border border-slate-200 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl"
                >
                  Simular Entrada + Disparar IA
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* WhatsApp Audio Test / Upload Modal */}
      {audioOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Mic className="w-5 h-5 text-purple-600" />
                Procesar Nota de Voz de WhatsApp
              </h2>
              <button onClick={() => setAudioOpen(false)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Sube un audio real (.ogg, .mp3, .wav, .m4a) para que Gemini/Whisper lo transcriba, o
              usa el texto de prueba para verificar cómo califica al cliente, pausa el bot y avisa
              al vendedor.
            </p>
            <form onSubmit={runAudioIngest} className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Contacto</label>
                  <input
                    value={audioForm.senderName}
                    onChange={(e) => setAudioForm({ ...audioForm, senderName: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Empresa</label>
                  <input
                    value={audioForm.company}
                    onChange={(e) => setAudioForm({ ...audioForm, company: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Archivo de audio (opcional si usas transcripción de prueba)
                </label>
                <input
                  type="file"
                  accept="audio/*"
                  onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
                  className="w-full mt-1 text-xs border border-slate-200 rounded-xl p-2"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Transcripción de respaldo / prueba
                </label>
                <textarea
                  rows={3}
                  value={audioForm.fallbackTranscript}
                  onChange={(e) =>
                    setAudioForm({ ...audioForm, fallbackTranscript: e.target.value })
                  }
                  className="w-full mt-1 px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAudioOpen(false)}
                  className="px-4 py-2 text-sm border border-slate-200 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={processingAudio}
                  className="px-5 py-2 text-sm font-bold bg-purple-600 hover:bg-purple-700 text-white rounded-xl"
                >
                  {processingAudio ? "Transcribiendo y calificando..." : "Procesar Audio + Calificar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Send Approved Meta WhatsApp Template (outside 24h window) */}
      {tplOpen && activeConv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <LayoutTemplate className="w-5 h-5 text-emerald-600" />
                Plantillas Oficiales de Meta · {activeConv.client?.company || activeConv.subject}
              </h2>
              <button onClick={() => setTplOpen(false)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Envía plantillas aprobadas directamente desde tu cuenta WhatsApp Business (WABA) para
              contactar clientes incluso cuando ya cerró la ventana de 24 horas.
            </p>

            {tplError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                {tplError}
              </div>
            )}

            {tplLoading ? (
              <div className="py-8 text-center text-xs text-slate-500">
                Consultando plantillas aprobadas en tu cuenta Meta Business...
              </div>
            ) : templates.length === 0 ? (
              <div className="p-5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-2.5">
                <div className="font-bold">Aún no tienes plantillas propias aprobadas en Meta</div>
                <p>
                  Crea tus plantillas en español (ej. <em>seguimiento_proforma</em>,{" "}
                  <em>oferta_semanal</em>, <em>posventa</em>) en WhatsApp Manager — Meta suele
                  aprobarlas en 1–2 minutos y aparecerán aquí automáticamente.
                </p>
                <a
                  href="https://business.facebook.com/wa/manage/message-templates/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl"
                >
                  Crear Plantilla en WhatsApp Manager <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ) : (
              <form onSubmit={sendMetaTemplate} className="space-y-4 text-sm">
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                    Selecciona una plantilla aprobada ({templates.length})
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {templates.map((t) => (
                      <button
                        type="button"
                        key={t.id}
                        onClick={() => selectTemplateItem(t)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                          selectedTpl?.id === t.id
                            ? "bg-emerald-600 text-white border-emerald-600"
                            : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-emerald-50"
                        }`}
                      >
                        {t.name} ({t.language})
                      </button>
                    ))}
                  </div>
                </div>

                {selectedTpl && (
                  <>
                    {selectedTpl.variableCount > 0 && (
                      <div className="space-y-2">
                        <div className="text-xs font-semibold text-slate-600">
                          Variables del mensaje ({selectedTpl.variableCount})
                        </div>
                        {tplVars.map((val, idx) => (
                          <div key={idx}>
                            <label className="text-[11px] text-slate-500">
                              Variable {`{{${idx + 1}}}`}
                            </label>
                            <input
                              required
                              value={val}
                              onChange={(e) => {
                                const next = [...tplVars];
                                next[idx] = e.target.value;
                                setTplVars(next);
                              }}
                              placeholder={`Valor para {{${idx + 1}}}`}
                              className="w-full mt-0.5 px-3 py-2 text-xs border border-slate-200 rounded-xl"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1">
                      <div className="text-[10px] font-bold uppercase tracking-wide text-emerald-800">
                        Vista previa personalizada ({selectedTpl.category})
                      </div>
                      {selectedTpl.headerText && (
                        <div className="text-xs font-bold text-slate-900">
                          {selectedTpl.headerText}
                        </div>
                      )}
                      <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                        {renderTemplatePreview(selectedTpl, tplVars)}
                      </p>
                    </div>
                  </>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setTplOpen(false)}
                    className="px-4 py-2 text-xs font-semibold border border-slate-200 rounded-xl"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={sendingTpl || !selectedTpl}
                    className="px-5 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {sendingTpl ? "Enviando..." : "Enviar Plantilla Oficial"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Custom Quick Replies Manager Modal */}
      {qrModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  ⚡ Respuestas Rápidas de tu Empresa
                </h2>
                <p className="text-xs text-slate-500">
                  Crea tus propios atajos (ej. <code>/requisitos</code>, <code>/tarifas</code>,{" "}
                  <code>/cita</code>). Úsalos en cualquier chat tocando el botón <code>/</code> o
                  escribiendo <code>/</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={handleSaveQuickReply}
              className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 text-xs"
            >
              <div className="font-bold text-slate-800">
                {qrEditingId ? "Editar respuesta rápida" : "+ Nueva respuesta rápida"}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="font-semibold text-slate-600">Atajo (comando)</label>
                  <input
                    required
                    value={qrForm.cmd}
                    onChange={(e) => setQrForm({ ...qrForm, cmd: e.target.value })}
                    placeholder="/requisitos"
                    className="w-full mt-1 px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-semibold text-slate-600">Título breve *</label>
                  <input
                    required
                    value={qrForm.label}
                    onChange={(e) => setQrForm({ ...qrForm, label: e.target.value })}
                    placeholder="Ej. Requisitos para iniciar servicio"
                    className="w-full mt-1 px-3 py-2 bg-white border border-slate-200 rounded-xl"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="font-semibold text-slate-600">Mensaje completo *</label>
                  <textarea
                    required
                    rows={3}
                    value={qrForm.text}
                    onChange={(e) => setQrForm({ ...qrForm, text: e.target.value })}
                    placeholder="Escribe el texto exacto que se insertará en el chat..."
                    className="w-full mt-1 px-3 py-2 bg-white border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                {qrEditingId && (
                  <button
                    type="button"
                    onClick={() => {
                      setQrEditingId(null);
                      setQrForm({ cmd: "", label: "", text: "" });
                    }}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-600 font-semibold"
                  >
                    Cancelar edición
                  </button>
                )}
                <button
                  type="submit"
                  disabled={qrSaving}
                  className="px-4 py-1.5 rounded-xl bg-[#0070C0] hover:bg-[#005a9e] text-white font-bold disabled:opacity-50"
                >
                  {qrSaving
                    ? "Guardando..."
                    : qrEditingId
                    ? "Actualizar respuesta"
                    : "Guardar respuesta rápida"}
                </button>
              </div>
            </form>

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700">
                Respuestas guardadas ({quickReplyTemplates.length})
              </div>
              {quickReplyTemplates.map((tpl) => (
                <div
                  key={tpl.id || tpl.cmd}
                  className="p-3 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-start justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-bold text-[#22115d]">
                      <code className="px-1.5 py-0.5 rounded bg-indigo-50 mr-1.5">{tpl.cmd}</code>
                      {tpl.label}
                    </div>
                    <div className="text-slate-600 whitespace-pre-wrap">{tpl.text}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setReplyText(tpl.text);
                        setQrModalOpen(false);
                        setQuickRepliesOpen(false);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-[11px]"
                    >
                      Usar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setQrEditingId(tpl.id);
                        setQrForm({ cmd: tpl.cmd, label: tpl.label, text: tpl.text });
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px]"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteQuickReply(tpl.id)}
                      className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-[11px]"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
