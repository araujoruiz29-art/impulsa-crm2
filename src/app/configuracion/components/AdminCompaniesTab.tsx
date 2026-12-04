"use client";

import React from "react";
import { Crown, KeyRound, Power, RefreshCw } from "lucide-react";
import type { AdminCompanyRow } from "../types";

interface AdminCompaniesTabProps {
  adminCompanies: AdminCompanyRow[];
  loadAdminCompanies: () => Promise<void>;
  setStatusMsg: React.Dispatch<React.SetStateAction<string>>;
}

export function AdminCompaniesTab({
  adminCompanies,
  loadAdminCompanies,
  setStatusMsg,
}: AdminCompaniesTabProps) {
  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-[#22115d] flex items-center gap-2">
            <Crown className="w-5 h-5 text-amber-500" /> Panel SuperAdmin · Compañías Registradas (
            {adminCompanies.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Control centralizado de todas las empresas en impulsa CRM: planes, conexiones activas,
            uso real y botón para suspender o reactivar accesos por suscripción.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/admin"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#140A33] hover:bg-indigo-950 text-white text-xs font-bold rounded-xl"
          >
            🛡️ Abrir Consola SaaS (/admin)
          </a>
          <button
            type="button"
            onClick={loadAdminCompanies}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Actualizar lista
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {adminCompanies.map((c) => (
          <div
            key={c.id}
            className={`p-4 rounded-2xl border space-y-3 ${
              c.active ? "bg-white border-slate-200" : "bg-rose-50/60 border-rose-200"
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
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {c.companyName} · Dueño: <strong>{c.ownerEmail || "N/D"}</strong>
                  {c.phone ? ` · Tel: ${c.phone}` : ""}
                </div>
                {!c.active && c.suspendedReason && (
                  <div className="text-xs text-rose-700 font-semibold mt-1">
                    Motivo suspensión: {c.suspendedReason}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={c.plan}
                  onChange={async (e) => {
                    const plan = e.target.value;
                    const r = await fetch("/api/admin/companies", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ id: c.id, plan }),
                    });
                    if (r.ok) {
                      setStatusMsg(`✅ Plan de "${c.brandName}" actualizado a ${plan}.`);
                      loadAdminCompanies();
                    }
                  }}
                  className="px-2.5 py-1.5 text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="PRUEBA">🧪 Modo Prueba (14 días)</option>
                  <option value="BASICO">Plan BÁSICO</option>
                  <option value="PRO">Plan PRO</option>
                  <option value="ENTERPRISE">Plan ENTERPRISE</option>
                </select>

                <button
                  type="button"
                  onClick={async () => {
                    await fetch("/api/workspaces", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ workspaceId: c.id }),
                    });
                    window.location.reload();
                  }}
                  className="px-3 py-1.5 text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-[#22115d] rounded-lg"
                >
                  Entrar al espacio
                </button>

                {c.ownerUserId && c.ownerUserId !== "superadmin" && (
                  <button
                    type="button"
                    onClick={async () => {
                      const np = prompt(
                        `Nueva contraseña para el dueño de "${c.brandName}" (${c.ownerEmail}):`
                      );
                      if (!np || np.length < 6) return;
                      const r = await fetch("/api/admin/companies", {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ id: c.id, resetOwnerPassword: np }),
                      });
                      if (r.ok) setStatusMsg(`✅ Contraseña restablecida para ${c.ownerEmail}.`);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-sky-50 hover:bg-sky-100 text-[#0070C0] rounded-lg"
                  >
                    <KeyRound className="w-3.5 h-3.5" /> Clave
                  </button>
                )}

                {c.id !== "default" && (
                  <button
                    type="button"
                    onClick={async () => {
                      const nextActive = !c.active;
                      let reason = "";
                      if (!nextActive) {
                        const input = prompt(
                          `Motivo de suspensión para "${c.brandName}" (opcional, ej. Mensualidad pendiente):`,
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
                      if (r.ok) {
                        setStatusMsg(
                          nextActive
                            ? `✅ Compañía "${c.brandName}" reactivada.`
                            : `⛔ Compañía "${c.brandName}" suspendida.`
                        );
                        loadAdminCompanies();
                      }
                    }}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-lg ${
                      c.active
                        ? "bg-rose-600 hover:bg-rose-700 text-white"
                        : "bg-emerald-600 hover:bg-emerald-700 text-white"
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" /> {c.active ? "Suspender" : "Activar"}
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] pt-2 border-t border-slate-100">
              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                👥 {c.stats.clientsCount} clientes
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
                <span
                  className={`px-2 py-0.5 rounded font-bold ${
                    c.connections.whatsapp
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-100 text-slate-400"
                  }`}
                >
                  WA
                </span>
                <span
                  className={`px-2 py-0.5 rounded font-bold ${
                    c.connections.social
                      ? "bg-indigo-100 text-indigo-800"
                      : "bg-slate-100 text-slate-400"
                  }`}
                >
                  FB/IG
                </span>
                <span
                  className={`px-2 py-0.5 rounded font-bold ${
                    c.connections.email
                      ? "bg-sky-100 text-sky-800"
                      : "bg-slate-100 text-slate-400"
                  }`}
                >
                  Mail
                </span>
                <span
                  className={`px-2 py-0.5 rounded font-bold ${
                    c.connections.ai
                      ? "bg-purple-100 text-purple-800"
                      : "bg-slate-100 text-slate-400"
                  }`}
                >
                  IA
                </span>
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
