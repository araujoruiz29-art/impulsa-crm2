"use client";

import React from "react";
import { KeyRound, Plus, Trash2 } from "lucide-react";
import type { TeamMember } from "../types";

interface TeamTabProps {
  brandName: string;
  teamOwner: { name: string; email: string; role: string } | null;
  canManageTeam: boolean;
  teamMembers: TeamMember[];
  newSeller: { name: string; email: string; password: string };
  setNewSeller: React.Dispatch<
    React.SetStateAction<{ name: string; email: string; password: string }>
  >;
  testing: boolean;
  setTesting: React.Dispatch<React.SetStateAction<boolean>>;
  setStatusMsg: React.Dispatch<React.SetStateAction<string>>;
  loadTeam: () => Promise<void>;
}

export function TeamTab({
  brandName,
  teamOwner,
  canManageTeam,
  teamMembers,
  newSeller,
  setNewSeller,
  testing,
  setTesting,
  setStatusMsg,
  loadTeam,
}: TeamTabProps) {
  return (
    <div className="space-y-5 text-sm">
      <div>
        <h2 className="text-base font-bold text-slate-900">
          Equipo y Vendedores de {brandName || "tu Empresa"}
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Crea cuentas individuales para tus vendedores. Cada vendedor inicia sesión con su propio
          correo y contraseña, y solo puede ver y trabajar dentro de esta empresa.
        </p>
      </div>

      {teamOwner && (
        <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 flex items-center justify-between gap-2 text-xs">
          <div>
            <span className="font-bold text-[#22115d]">{teamOwner.name || "Dueño"}</span>{" "}
            <span className="text-slate-600">({teamOwner.email})</span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#22115d] text-white font-bold text-[10px]">
            DUEÑO / ADMIN
          </span>
        </div>
      )}

      {canManageTeam && (
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="text-xs font-bold text-slate-800">+ Agregar nuevo vendedor</div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              value={newSeller.name}
              onChange={(e) => setNewSeller({ ...newSeller, name: e.target.value })}
              placeholder="Nombre (ej. María Pérez)"
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
            />
            <input
              type="email"
              value={newSeller.email}
              onChange={(e) => setNewSeller({ ...newSeller, email: e.target.value })}
              placeholder="correo@empresa.com"
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
            />
            <input
              type="password"
              value={newSeller.password}
              onChange={(e) => setNewSeller({ ...newSeller, password: e.target.value })}
              placeholder="Contraseña (mín. 6 caracteres)"
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
            />
            <button
              type="button"
              disabled={testing}
              onClick={async () => {
                setTesting(true);
                setStatusMsg("");
                try {
                  const r = await fetch("/api/team", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(newSeller),
                  });
                  const d = await r.json();
                  if (r.ok) {
                    setNewSeller({ name: "", email: "", password: "" });
                    setStatusMsg(
                      `✅ Vendedor "${d.member.name}" creado. Ya puede iniciar sesión en /login.`
                    );
                    await loadTeam();
                  } else {
                    setStatusMsg(`❌ ${d.error}`);
                  }
                } finally {
                  setTesting(false);
                }
              }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#0070C0] hover:bg-[#005a9e] text-white text-xs font-bold rounded-xl"
            >
              <Plus className="w-4 h-4" /> Crear vendedor
            </button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {teamMembers.map((m) => (
          <div
            key={m.id}
            className="p-3.5 rounded-xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-3"
          >
            <div>
              <div className="font-bold text-slate-900 flex items-center gap-2">
                <span>{m.name}</span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    m.active ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-700"
                  }`}
                >
                  {m.active ? "ACTIVO" : "PAUSADO"}
                </span>
              </div>
              <div className="text-xs text-slate-500">{m.email} · Rol: Vendedor</div>
            </div>
            {canManageTeam && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const r = await fetch("/api/team", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ id: m.id, active: !m.active }),
                    });
                    if (r.ok) {
                      setStatusMsg(
                        m.active
                          ? `⏸️ Vendedor "${m.name}" pausado.`
                          : `✅ Vendedor "${m.name}" reactivado.`
                      );
                      loadTeam();
                    }
                  }}
                  className="px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg"
                >
                  {m.active ? "Pausar acceso" : "Reactivar"}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const np = prompt(`Nueva contraseña para ${m.name} (mínimo 6 caracteres):`);
                    if (!np || np.length < 6) return;
                    const r = await fetch("/api/team", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ id: m.id, newPassword: np }),
                    });
                    if (r.ok) setStatusMsg(`✅ Contraseña actualizada para ${m.name}.`);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-sky-50 hover:bg-sky-100 text-[#0070C0] rounded-lg"
                >
                  <KeyRound className="w-3.5 h-3.5" /> Clave
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!confirm(`¿Eliminar el acceso del vendedor "${m.name}" (${m.email})?`)) return;
                    const r = await fetch(`/api/team?id=${encodeURIComponent(m.id)}`, {
                      method: "DELETE",
                    });
                    if (r.ok) {
                      setStatusMsg(`🗑️ Vendedor "${m.name}" eliminado.`);
                      loadTeam();
                    }
                  }}
                  className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                  title="Eliminar vendedor"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        ))}
        {teamMembers.length === 0 && (
          <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-2xl">
            Aún no hay vendedores adicionales en esta empresa. Usa el formulario superior para crear
            accesos para tu equipo.
          </div>
        )}
      </div>
    </div>
  );
}
