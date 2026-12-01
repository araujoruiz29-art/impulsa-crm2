"use client";

import React, { useEffect, useState } from "react";
import { Sparkles, Check, Send, Copy, Loader2, CalendarDays } from "lucide-react";

export interface WeeklyContentItem {
  id: string;
  day: string;
  time: string;
  format: string;
  title: string;
  hook: string;
  script: string;
  caption: string;
  cta: string;
  status: "BORRADOR" | "APROBADO" | "PUBLICADO";
}

export function WeeklyContentStudio() {
  const [goal, setGoal] = useState("Atraer clientes nuevos y generar consultas por WhatsApp");
  const [tone, setTone] = useState("Profesional, cercano y directo");
  const [items, setItems] = useState<WeeklyContentItem[]>([]);
  const [generating, setGenerating] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("weekly_content_plan") || "[]");
      if (Array.isArray(saved)) setItems(saved);
    } catch {
      // ignore
    }
  }, []);

  const saveLocal = (next: WeeklyContentItem[]) => {
    setItems(next);
    try {
      localStorage.setItem("weekly_content_plan", JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const generateWeek = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/content/weekly", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate_week", goal, tone }),
      });
      const d = await res.json();
      if (res.ok && Array.isArray(d.items)) {
        saveLocal(d.items);
        setMsg("✅ Semana de 7 publicaciones generada. Revisa y aprueba cada una antes de publicar.");
      } else {
        setErr(d.error || "No se pudo generar la semana.");
      }
    } finally {
      setGenerating(false);
    }
  };

  const toggleApprove = (id: string) => {
    saveLocal(
      items.map((it) =>
        it.id === id
          ? { ...it, status: it.status === "APROBADO" ? "BORRADOR" : "APROBADO" }
          : it
      )
    );
  };

  const updateField = (id: string, field: keyof WeeklyContentItem, val: string) => {
    saveLocal(items.map((it) => (it.id === id ? { ...it, [field]: val } : it)));
  };

  const publishItem = async (it: WeeklyContentItem) => {
    if (it.status !== "APROBADO") return;
    setPublishingId(it.id);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/content/weekly", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "publish_social",
          id: it.id,
          approved: true,
          caption: `${it.caption}\n\n${it.cta}`,
          target: "facebook",
        }),
      });
      const d = await res.json();
      if (res.ok) {
        saveLocal(items.map((x) => (x.id === it.id ? { ...x, status: "PUBLICADO" } : x)));
        setMsg(d.message || "✅ Publicado en Facebook.");
      } else {
        setErr(d.error || "No se pudo publicar.");
      }
    } finally {
      setPublishingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <form onSubmit={generateWeek} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-indigo-600" />
              Estudio Semanal IA (7 guiones Lun–Dom + Aprobación en 1 clic)
            </h2>
            <p className="text-slate-500 mt-0.5">
              Genera toda la semana con los productos reales de tu empresa, aprueba en 1 clic y publica directo en tu Página de Facebook.
            </p>
          </div>
          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#22115d] hover:bg-indigo-900 text-white font-extrabold disabled:opacity-50"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {generating ? "Generando 7 días..." : "Generar Semana (7 días)"}
          </button>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="font-bold text-slate-600">Objetivo de la semana</label>
            <input
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="font-bold text-slate-600">Tono de comunicación</label>
            <input
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>
        </div>
      </form>

      {msg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900">{msg}</div>}
      {err && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-900">{err}</div>}

      {items.length > 0 && (
        <div className="grid md:grid-cols-2 gap-4">
          {items.map((it) => (
            <div
              key={it.id}
              className={`bg-white rounded-2xl border p-4 space-y-2.5 text-xs ${
                it.status === "PUBLICADO"
                  ? "border-sky-300 bg-sky-50/30"
                  : it.status === "APROBADO"
                  ? "border-emerald-300 bg-emerald-50/30"
                  : "border-slate-200"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-900 font-extrabold">
                    {it.day} · {it.time}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">{it.format}</span>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    it.status === "PUBLICADO"
                      ? "bg-sky-600 text-white"
                      : it.status === "APROBADO"
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {it.status}
                </span>
              </div>

              <input
                value={it.title}
                onChange={(e) => updateField(it.id, "title", e.target.value)}
                className="w-full font-extrabold text-sm text-slate-900 bg-transparent border-b border-transparent focus:border-indigo-300 outline-none"
              />

              <div>
                <div className="font-bold text-slate-500">Gancho (0-3s):</div>
                <div className="text-slate-800 font-semibold">{it.hook}</div>
              </div>

              <div>
                <div className="font-bold text-slate-500">Guion:</div>
                <textarea
                  rows={3}
                  value={it.script}
                  onChange={(e) => updateField(it.id, "script", e.target.value)}
                  className="mt-0.5 w-full p-2 rounded-xl border border-slate-200 bg-slate-50/60"
                />
              </div>

              <div>
                <div className="font-bold text-slate-500">Caption para publicar:</div>
                <textarea
                  rows={2}
                  value={it.caption}
                  onChange={(e) => updateField(it.id, "caption", e.target.value)}
                  className="mt-0.5 w-full p-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleApprove(it.id)}
                    disabled={it.status === "PUBLICADO"}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-extrabold ${
                      it.status === "APROBADO"
                        ? "bg-emerald-600 text-white"
                        : "bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
                    } disabled:opacity-40`}
                  >
                    <Check className="w-3.5 h-3.5" /> {it.status === "APROBADO" ? "Aprobado" : "Aprobar"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(`${it.title}\n\nGancho: ${it.hook}\n\n${it.script}\n\nCaption:\n${it.caption}\n${it.cta}`);
                      setMsg("📋 Guion y caption copiados.");
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copiar
                  </button>
                </div>

                <button
                  type="button"
                  disabled={it.status !== "APROBADO" || publishingId === it.id}
                  onClick={() => publishItem(it)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0070C0] hover:bg-[#005a9e] text-white font-extrabold disabled:opacity-40"
                  title={it.status !== "APROBADO" ? "Aprueba primero para poder publicar" : "Publicar en Página de Facebook"}
                >
                  {publishingId === it.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  Publicar en FB
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
