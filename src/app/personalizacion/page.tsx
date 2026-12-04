"use client";

import React, { useEffect, useState } from "react";
import { SlidersHorizontal, Plus, Trash2, Layers, FormInput, Check } from "lucide-react";

interface StageDef {
  id: string;
  key: string;
  label: string;
  dotColor: string;
  probability: number;
  sortOrder: number;
  isWon: boolean;
  isLost: boolean;
  requiredField: string;
}

interface CustomFieldDef {
  id: string;
  entityType: string;
  key: string;
  label: string;
  fieldType: string;
  optionsJson: string;
  required: boolean;
}

export default function PersonalizacionPage() {
  const [stages, setStages] = useState<StageDef[]>([]);
  const [fields, setFields] = useState<CustomFieldDef[]>([]);
  const [loading, setLoading] = useState(true);
  const [savedToast, setSavedToast] = useState("");

  const [newStage, setNewStage] = useState({
    label: "",
    probability: 40,
    requiredField: "",
    dotColor: "bg-sky-500",
  });

  const [newField, setNewField] = useState({
    entityType: "ACCOUNT",
    label: "",
    fieldType: "TEXT",
    optionsText: "",
    required: false,
  });

  const load = async () => {
    setLoading(true);
    const [sRes, fRes] = await Promise.all([
      fetch("/api/crm/stages"),
      fetch("/api/crm/custom-fields"),
    ]);
    const [sData, fData] = await Promise.all([sRes.json(), fRes.json()]);
    setStages(sData.stages || []);
    setFields(fData.fields || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const flash = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(""), 2500);
  };

  const addStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStage.label.trim()) return;
    const res = await fetch("/api/crm/stages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newStage),
    });
    if (res.ok) {
      setNewStage({ label: "", probability: 40, requiredField: "", dotColor: "bg-sky-500" });
      flash("Etapa agregada al embudo.");
      load();
    }
  };

  const updateStage = async (id: string, patch: Partial<StageDef>) => {
    await fetch("/api/crm/stages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    flash("Etapa actualizada.");
    load();
  };

  const deleteStage = async (id: string) => {
    if (!confirm("¿Eliminar esta etapa del pipeline?")) return;
    await fetch(`/api/crm/stages?id=${id}`, { method: "DELETE" });
    load();
  };

  const addField = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newField.label.trim()) return;
    const res = await fetch("/api/crm/custom-fields", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newField),
    });
    if (res.ok) {
      setNewField({ entityType: "ACCOUNT", label: "", fieldType: "TEXT", optionsText: "", required: false });
      flash("Campo personalizado creado.");
      load();
    }
  };

  const deleteField = async (id: string) => {
    if (!confirm("¿Eliminar este campo personalizado?")) return;
    await fetch(`/api/crm/custom-fields?id=${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <SlidersHorizontal className="w-6 h-6 text-[#0070C0]" />
            Personalización Sin Código y Blueprint
          </h1>
          <p className="text-sm text-slate-500">
            Adapta las etapas del embudo, reglas obligatorias Blueprint y campos personalizados de tu empresa sin programar.
          </p>
        </div>
        {savedToast && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-200">
            <Check className="w-3.5 h-3.5" /> {savedToast}
          </div>
        )}
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Cargando configuración...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 1. Pipeline Stages + Blueprint */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#0070C0]" />
                Etapas del Pipeline y Reglas Blueprint
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Define la probabilidad por etapa (para el pronóstico BI) y qué campo es obligatorio al mover un acuerdo.
              </p>
            </div>

            <div className="space-y-2">
              {stages.map((st) => (
                <div
                  key={st.id}
                  className="p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-[140px]">
                    <span className={`w-2.5 h-2.5 rounded-full ${st.dotColor}`} />
                    <span className="font-semibold text-slate-900">{st.label}</span>
                    <span className="text-[10px] text-slate-400">({st.key})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      defaultValue={st.probability}
                      onBlur={(e) => updateStage(st.id, { probability: Number(e.target.value) })}
                      className="w-16 px-2 py-1 border border-slate-200 rounded-lg text-right"
                      title="Probabilidad %"
                    />
                    <span className="text-slate-400">%</span>
                    <select
                      value={st.requiredField}
                      onChange={(e) => updateStage(st.id, { requiredField: e.target.value })}
                      className="px-2 py-1 border border-slate-200 rounded-lg bg-white"
                      title="Regla Blueprint"
                    >
                      <option value="">Sin regla Blueprint</option>
                      <option value="amount">Exigir Monto &gt; 0</option>
                      <option value="expectedCloseDate">Exigir Fecha Cierre</option>
                      <option value="lostReason">Exigir Motivo Pérdida</option>
                    </select>
                    <button
                      onClick={() => deleteStage(st.id)}
                      className="p-1 text-slate-400 hover:text-rose-600"
                      title="Eliminar etapa"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={addStage} className="pt-3 border-t border-slate-200 space-y-2.5 text-xs">
              <div className="font-bold text-slate-700">Agregar nueva etapa</div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  value={newStage.label}
                  onChange={(e) => setNewStage({ ...newStage, label: e.target.value })}
                  placeholder="Ej. Demostración"
                  className="px-3 py-2 border border-slate-200 rounded-xl"
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={newStage.probability}
                  onChange={(e) => setNewStage({ ...newStage, probability: Number(e.target.value) })}
                  placeholder="Probabilidad %"
                  className="px-3 py-2 border border-slate-200 rounded-xl"
                />
                <select
                  value={newStage.requiredField}
                  onChange={(e) => setNewStage({ ...newStage, requiredField: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
                >
                  <option value="">Blueprint: Ninguno</option>
                  <option value="amount">Exigir Monto &gt; 0</option>
                  <option value="expectedCloseDate">Exigir Fecha Cierre</option>
                  <option value="lostReason">Exigir Motivo Pérdida</option>
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0070C0] hover:bg-[#005a9c] text-white font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Agregar Etapa
                </button>
              </div>
            </form>
          </div>

          {/* 2. Custom Fields */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FormInput className="w-4 h-4 text-[#0070C0]" />
                Campos Personalizados por Módulo
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Agrega campos propios (ej. Cédula Jurídica, Sucursal, Tipo de Contrato) que aparecen automáticamente en los formularios.
              </p>
            </div>

            {fields.length === 0 ? (
              <p className="text-xs text-slate-500 bg-slate-50 p-4 rounded-xl">
                Aún no has creado campos personalizados. Agrega el primero abajo.
              </p>
            ) : (
              <div className="space-y-2">
                {fields.map((f) => (
                  <div
                    key={f.id}
                    className="p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold mr-2">
                        {f.entityType}
                      </span>
                      <span className="font-semibold text-slate-900">{f.label}</span>
                      <span className="text-slate-400 ml-2">
                        {f.fieldType} {f.required ? "· Obligatorio" : ""}
                      </span>
                    </div>
                    <button
                      onClick={() => deleteField(f.id)}
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={addField} className="pt-3 border-t border-slate-200 space-y-2.5 text-xs">
              <div className="font-bold text-slate-700">Crear campo personalizado</div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newField.entityType}
                  onChange={(e) => setNewField({ ...newField, entityType: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
                >
                  <option value="ACCOUNT">Módulo: Cuentas</option>
                  <option value="CLIENT">Módulo: Contactos / Leads</option>
                  <option value="DEAL">Módulo: Acuerdos</option>
                  <option value="TICKET">Módulo: Tickets</option>
                </select>
                <select
                  value={newField.fieldType}
                  onChange={(e) => setNewField({ ...newField, fieldType: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
                >
                  <option value="TEXT">Texto</option>
                  <option value="NUMBER">Número</option>
                  <option value="SELECT">Lista desplegable</option>
                  <option value="DATE">Fecha</option>
                </select>
                <input
                  required
                  value={newField.label}
                  onChange={(e) => setNewField({ ...newField, label: e.target.value })}
                  placeholder="Etiqueta (ej. Sucursal)"
                  className="col-span-2 px-3 py-2 border border-slate-200 rounded-xl"
                />
                {newField.fieldType === "SELECT" && (
                  <input
                    value={newField.optionsText}
                    onChange={(e) => setNewField({ ...newField, optionsText: e.target.value })}
                    placeholder="Opciones separadas por coma (ej. San José, Heredia, Cartago)"
                    className="col-span-2 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                )}
                <label className="inline-flex items-center gap-2 text-slate-600">
                  <input
                    type="checkbox"
                    checked={newField.required}
                    onChange={(e) => setNewField({ ...newField, required: e.target.checked })}
                  />
                  Campo obligatorio
                </label>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0070C0] hover:bg-[#005a9c] text-white font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Crear Campo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
