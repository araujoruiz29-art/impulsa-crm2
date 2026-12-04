"use client";

import React, { Suspense, useState } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, Mail, ArrowRight, ShieldCheck } from "lucide-react";

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [logoAnimKey, setLogoAnimKey] = useState(0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo completar el acceso.");
      } else {
        if (data.role === "PLATFORM_ADMIN") {
          router.push("/admin");
          router.refresh();
          return;
        }
        const nextPath = searchParams.get("next") || "/";
        router.push(nextPath.startsWith("/") ? nextPath : "/");
        router.refresh();
      }
    } catch {
      setError("Error de conexión con el servidor.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#F7F8FC] via-[#EEF1FA] to-[#E9E4F8] p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/90 shadow-xl p-8 space-y-5">
        {/* Exact Impulsa CRM Logo with 4.5s Entrance Effect */}
        <div
          key={logoAnimKey}
          onClick={() => setLogoAnimKey((k) => k + 1)}
          title="Haz clic para repetir la animación"
          className="flex flex-col items-center justify-center gap-1.5 cursor-pointer select-none"
        >
          <div className="relative flex items-center justify-center w-[88px] h-[88px]">
            {/* Expanding brand glow halo */}
            <span
              aria-hidden="true"
              className="login-logo-halo pointer-events-none absolute inset-1 rounded-full bg-gradient-to-tr from-[#22115d]/30 via-[#1254ff]/25 to-[#0070c0]/30 blur-xl"
            />
            {/* Rotating orbital accent ring */}
            <span
              aria-hidden="true"
              className="login-logo-ring pointer-events-none absolute inset-0 rounded-full border-2 border-transparent border-t-[#1254ff]/70 border-r-[#22115d]/50"
            />
            {/* Emblem with 4.5s reveal & shimmer sweep */}
            <div className="login-logo-reveal relative w-[68px] h-[68px] rounded-2xl overflow-hidden flex items-center justify-center">
              <Image
                src="/brand/impulsa-symbol.svg"
                alt="impulsa CRM"
                width={68}
                height={68}
                priority
                className="w-[68px] h-[68px] object-contain"
              />
              <span
                aria-hidden="true"
                className="login-logo-shimmer pointer-events-none absolute inset-y-0 -left-4 w-8 bg-gradient-to-r from-transparent via-white/75 to-transparent"
              />
            </div>
          </div>

          <span className="login-wordmark-reveal flex flex-col items-center font-bold text-[28px] leading-[1.08] tracking-[-1px] text-[#22115d]">
            impulsa
            <small className="text-[10px] font-semibold tracking-[4px] leading-none text-[#22115d] mt-1.5 ml-1 uppercase">
              CRM
            </small>
          </span>
          <p className="text-xs text-slate-500 mt-1 text-center">
            Plataforma Multiempresa · Espacio 100% privado por compañía
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">
              Correo electrónico *
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="correo@tuempresa.com"
                className="w-full pl-10 pr-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#22115d]/20"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">
              Contraseña *
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full pl-10 pr-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#22115d]/20"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-[#22115d] hover:bg-[#2d1878] text-white font-bold text-sm rounded-xl shadow-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
          >
            {loading ? "Verificando..." : "Entrar al CRM"}
            {!loading && <ArrowRight className="w-4 h-4" />}
          </button>
        </form>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-center gap-1.5 text-[11px] text-slate-400 text-center">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          Cada empresa cuenta con datos, proformas, WhatsApp e IA 100% privados
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-slate-500">
          Cargando acceso...
        </div>
      }
    >
      <LoginFormInner />
    </Suspense>
  );
}
