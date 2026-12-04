"use client";

import React, { Suspense, useState } from "react";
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
        {/* Transparent Impulsa CRM Logo: 4.5s Back-to-Front 3D Zoom + Per-Shape Motion */}
        <div
          key={logoAnimKey}
          onClick={() => setLogoAnimKey((k) => k + 1)}
          title="Haz clic para repetir la animación"
          className="flex flex-col items-center justify-center gap-1.5 cursor-pointer select-none"
        >
          <div className="login-logo-depth flex flex-col items-center justify-center gap-1.5">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 160 160"
              fill="none"
              aria-label="impulsa CRM"
              className="w-[76px] h-[76px] overflow-visible bg-transparent"
            >
              <defs>
                <linearGradient id="login-sun" x1="32" y1="20" x2="126" y2="143" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#FFEB22" />
                  <stop offset=".47" stopColor="#FFDC08" />
                  <stop offset="1" stopColor="#FFAA00" />
                </linearGradient>
                <linearGradient id="login-blue" x1="86" y1="28" x2="150" y2="53" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#00B8EE" />
                  <stop offset="1" stopColor="#1254FF" />
                </linearGradient>
                <linearGradient id="login-pink" x1="16" y1="134" x2="73" y2="107" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#F95599" />
                  <stop offset="1" stopColor="#E82068" />
                </linearGradient>
              </defs>
              {/* Figura 1: Cinta amarilla/dorada */}
              <g className="impulsa-piece-sun">
                <path
                  d="M53 15C71 15 86 29 86 48C86 67 94 80 113 80C132 80 146 94 146 113C146 132 132 146 113 146C94 146 80 132 80 113C80 94 67 81 48 81C29 81 15 67 15 48C15 29 32 15 53 15Z"
                  fill="url(#login-sun)"
                />
                <path
                  d="M53 15C69 21 74 35 74 49C74 74 87 91 111 91C134 91 142 111 136 133C143 127 146 120 146 113C146 94 132 80 113 80C94 80 86 67 86 48C86 29 71 15 53 15Z"
                  fill="#FFBE00"
                  opacity=".45"
                />
              </g>
              {/* Figura 2: Esfera azul/celeste */}
              <g className="impulsa-piece-blue">
                <circle cx="123" cy="42" r="33" fill="#1254FF" />
                <circle cx="117" cy="47" r="29" fill="url(#login-blue)" />
              </g>
              {/* Figura 3: Esfera fucsia/rosa */}
              <g className="impulsa-piece-pink">
                <circle cx="39" cy="121" r="33" fill="#F64C8D" />
                <circle cx="35" cy="125" r="28" fill="url(#login-pink)" />
              </g>
            </svg>

            <span className="login-wordmark-zoom flex flex-col items-center font-bold text-[28px] leading-[1.08] tracking-[-1px] text-[#22115d]">
              impulsa
              <small className="text-[10px] font-semibold tracking-[4px] leading-none text-[#22115d] mt-1.5 ml-1 uppercase">
                CRM
              </small>
            </span>
          </div>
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
