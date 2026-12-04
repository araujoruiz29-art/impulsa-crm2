"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
  Building2,
  User,
  Eye,
  EyeOff,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";
import { stripWhiteBackground } from "@/lib/remove-white-bg";

interface CustomLoginBrand {
  workspaceId?: string;
  brandName: string;
  logoPath: string;
  primaryColor?: string;
}

function ImpulsaAnimatedSymbol({ className = "w-44 h-44" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 160 160"
      fill="none"
      aria-label="impulsa CRM"
      className={`${className} overflow-visible bg-transparent`}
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
  );
}

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode = searchParams.get("mode") === "register" ? "register" : "login";
  const workspaceParam = (searchParams.get("workspace") || "").trim();

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [name, setName] = useState("");
  const [brandName, setBrandName] = useState("");
  const [defaultCurrency, setDefaultCurrency] = useState("CRC");
  const [defaultTaxMode, setDefaultTaxMode] = useState("IVA_INCLUIDO");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [logoAnimKey, setLogoAnimKey] = useState(0);
  const [customBrand, setCustomBrand] = useState<CustomLoginBrand | null>(null);
  const [cleanClientLogo, setCleanClientLogo] = useState<string>("");

  useEffect(() => {
    let active = true;
    const loadBrand = async () => {
      if (workspaceParam) {
        try {
          const res = await fetch(`/api/public/brand?workspace=${encodeURIComponent(workspaceParam)}`);
          if (res.ok) {
            const data = await res.json();
            if (active && data?.brand && (data.brand.logoPath || data.brand.brandName)) {
              setCustomBrand(data.brand);
              try {
                localStorage.setItem("impulsa_login_brand", JSON.stringify(data.brand));
              } catch {
                // ignore storage errors
              }
              return;
            }
          }
        } catch {
          // ignore network errors
        }
      }

      try {
        const saved = localStorage.getItem("impulsa_login_brand");
        if (saved && active) {
          const parsed = JSON.parse(saved) as CustomLoginBrand;
          if (parsed && (parsed.logoPath || parsed.brandName)) {
            setCustomBrand(parsed);
          }
        }
      } catch {
        // ignore parse errors
      }
    };
    loadBrand();
    return () => {
      active = false;
    };
  }, [workspaceParam]);

  // Automatically remove solid white background from any uploaded client logo
  useEffect(() => {
    let active = true;
    const rawLogo = customBrand?.logoPath?.trim() || "";
    if (!rawLogo) {
      setCleanClientLogo("");
      return;
    }
    stripWhiteBackground(rawLogo).then((transparentUrl) => {
      if (active) setCleanClientLogo(transparentUrl);
    });
    return () => {
      active = false;
    };
  }, [customBrand?.logoPath]);

  const hasCustomLogo = Boolean(cleanClientLogo || customBrand?.logoPath?.trim());
  const displayBrandName = customBrand?.brandName?.trim() || "Impulsa CRM";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const endpoint = mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload =
        mode === "register"
          ? { name, email, password, brandName, defaultCurrency, defaultTaxMode }
          : { email, password, rememberMe };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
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
        // Refresh cached client logo for future visits to /login
        try {
          const sRes = await fetch("/api/settings");
          if (sRes.ok) {
            const sData = await sRes.json();
            if (sData?.company) {
              localStorage.setItem(
                "impulsa_login_brand",
                JSON.stringify({
                  workspaceId: sData.company.id,
                  brandName: sData.company.brandName || "",
                  logoPath: sData.company.logoPath || "",
                  primaryColor: sData.company.primaryColor || "#22115d",
                })
              );
            }
          }
        } catch {
          // non-blocking
        }
        const nextPath = searchParams.get("next") || "/";
        router.push(mode === "register" ? "/" : nextPath.startsWith("/") ? nextPath : "/");
        router.refresh();
      }
    } catch {
      setError("Error de conexión con el servidor.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#0c071e] text-white flex flex-col justify-between">
      {/* Ambient Impulsa CRM brand lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(62% 54% at 22% 62%, rgba(34, 17, 93, 0.72) 0%, rgba(18, 84, 255, 0.14) 48%, rgba(12, 7, 30, 0) 78%), radial-gradient(48% 48% at 84% 26%, rgba(0, 112, 192, 0.24) 0%, rgba(34, 17, 93, 0.22) 45%, rgba(12, 7, 30, 0) 75%)",
        }}
      />

      {/* Top Navigation Bar — Always Impulsa CRM */}
      <header className="relative z-10 w-full max-w-7xl mx-auto px-6 sm:px-10 pt-6 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setLogoAnimKey((k) => k + 1)}
          className="flex items-center gap-2.5 group cursor-pointer"
          title="Repetir animación del logo"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" fill="none" className="w-7 h-7">
            <defs>
              <linearGradient id="nav-sun" x1="32" y1="20" x2="126" y2="143" gradientUnits="userSpaceOnUse">
                <stop stopColor="#FFEB22" />
                <stop offset=".47" stopColor="#FFDC08" />
                <stop offset="1" stopColor="#FFAA00" />
              </linearGradient>
              <linearGradient id="nav-blue" x1="86" y1="28" x2="150" y2="53" gradientUnits="userSpaceOnUse">
                <stop stopColor="#00B8EE" />
                <stop offset="1" stopColor="#1254FF" />
              </linearGradient>
              <linearGradient id="nav-pink" x1="16" y1="134" x2="73" y2="107" gradientUnits="userSpaceOnUse">
                <stop stopColor="#F95599" />
                <stop offset="1" stopColor="#E82068" />
              </linearGradient>
            </defs>
            <path
              d="M53 15C71 15 86 29 86 48C86 67 94 80 113 80C132 80 146 94 146 113C146 132 132 146 113 146C94 146 80 132 80 113C80 94 67 81 48 81C29 81 15 67 15 48C15 29 32 15 53 15Z"
              fill="url(#nav-sun)"
            />
            <circle cx="123" cy="42" r="33" fill="#1254FF" />
            <circle cx="117" cy="47" r="29" fill="url(#nav-blue)" />
            <circle cx="39" cy="121" r="33" fill="#F64C8D" />
            <circle cx="35" cy="125" r="28" fill="url(#nav-pink)" />
          </svg>
          <span className="font-display font-bold text-lg tracking-tight text-white">
            impulsa <span className="text-[10px] font-semibold tracking-[3px] text-[#7cc4ff] uppercase ml-0.5">CRM</span>
          </span>
        </button>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="hidden sm:inline">¿Necesitas ayuda?</span>
          <a
            href="mailto:soporte@impulsacrm.com"
            className="inline-flex items-center gap-1 font-semibold text-white/90 hover:text-[#7cc4ff] transition"
          >
            Soporte <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </header>

      {/* Main Split Layout */}
      <main className="relative z-10 w-full max-w-7xl mx-auto px-6 sm:px-10 py-8 lg:py-10 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left Hero Showcase — Always Impulsa CRM Animated 3D Logo */}
        <section className="lg:col-span-7 flex flex-col items-center lg:items-start text-center lg:text-left space-y-6">
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.22em] uppercase text-[#9dbbff]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#1254ff]" />
            MÁS CLARIDAD · MÁS VENTAS
          </div>

          <h1 className="font-display text-4xl sm:text-5xl lg:text-[56px] font-bold tracking-[-0.03em] leading-[1.06] text-white max-w-xl">
            Tu negocio,
            <br />
            <span className="bg-gradient-to-r from-white via-[#dbe8ff] to-[#8ab4ff] bg-clip-text text-transparent">
              en una mejor luz.
            </span>
          </h1>

          <p className="text-sm sm:text-base text-slate-300/80 max-w-md leading-relaxed">
            Un espacio inteligente para tus clientes, acuerdos, proformas PDF, WhatsApp, soporte SLA y tu Agente IA 24/7.
          </p>

          {/* Impulsa CRM 4.5s Transparent 3D Back-to-Front Animated Logo */}
          <div
            key={logoAnimKey}
            onClick={() => setLogoAnimKey((k) => k + 1)}
            title="Haz clic para repetir la animación"
            className="py-2 sm:py-4 cursor-pointer select-none flex flex-col items-center lg:items-start"
          >
            <div className="login-logo-depth flex items-center gap-6">
              <ImpulsaAnimatedSymbol className="w-36 h-36 sm:w-44 sm:h-44" />
              <div className="login-wordmark-zoom hidden sm:flex flex-col items-start">
                <span className="font-display font-bold text-4xl tracking-[-1.5px] text-white leading-none">
                  impulsa
                </span>
                <span className="text-xs font-semibold tracking-[5px] text-[#7cc4ff] uppercase mt-2 ml-0.5">
                  CRM ENTERPRISE
                </span>
              </div>
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-3 text-xs text-slate-400/90 pt-2">
            <span className="w-6 h-px bg-white/25" />
            <span>Menos fricción. Más cierres efectivos.</span>
          </div>
        </section>

        {/* Right Column: Company Transparent Logo ABOVE Login Card + Glassmorphic Auth Card */}
        <section className="lg:col-span-5 w-full max-w-md mx-auto lg:ml-auto space-y-4">
          {hasCustomLogo && (
            <div className="flex flex-col items-center justify-center gap-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cleanClientLogo || customBrand!.logoPath}
                alt={displayBrandName}
                className="max-h-24 max-w-[240px] w-auto h-auto object-contain bg-transparent drop-shadow-[0_10px_24px_rgba(18,84,255,0.22)]"
              />
              {customBrand?.brandName && (
                <span className="text-[11px] font-semibold tracking-[0.26em] uppercase text-[#9dbbff]/90">
                  {customBrand.brandName}
                </span>
              )}
            </div>
          )}

          <div className="rounded-3xl bg-white/[0.045] backdrop-blur-2xl border border-white/[0.12] shadow-[0_24px_80px_rgba(6,3,18,0.65)] p-7 sm:p-8 space-y-5">
            {/* Top Icon Badge + Heading */}
            <div className="space-y-2.5">
              {!hasCustomLogo && (
                <div className="w-10 h-10 rounded-xl bg-white/[0.07] border border-white/10 flex items-center justify-center text-[#9dbbff]">
                  <Sparkles className="w-5 h-5" />
                </div>
              )}
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-white">
                  {mode === "login" ? "Bienvenido de nuevo." : "Crea tu empresa."}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  {mode === "login"
                    ? `Ingresa a tu espacio privado en ${displayBrandName}.`
                    : "Configura tu espacio multiempresa en menos de 1 minuto."}
                </p>
              </div>
            </div>

            {/* Mode Switch */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-white/[0.05] border border-white/[0.08] text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
                className={`py-2 rounded-xl transition ${
                  mode === "login"
                    ? "bg-[#22115d] text-white shadow-sm border border-white/15"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError("");
                }}
                className={`py-2 rounded-xl transition ${
                  mode === "register"
                    ? "bg-[#22115d] text-white shadow-sm border border-white/15"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Crear nueva empresa
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === "register" && (
                <>
                  <div>
                    <label className="text-xs font-medium text-slate-300 block mb-1.5">
                      Nombre de tu empresa *
                    </label>
                    <div className="relative">
                      <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={brandName}
                        onChange={(e) => setBrandName(e.target.value)}
                        placeholder="Ej. Distribuidora Norte S.A."
                        className="w-full pl-10 pr-3 py-2.5 text-sm bg-white/[0.05] border border-white/10 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-[#1254ff] focus:ring-2 focus:ring-[#1254ff]/25 transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-slate-300 block mb-1.5">
                      Tu nombre completo
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ej. Carlos Ramírez"
                        className="w-full pl-10 pr-3 py-2.5 text-sm bg-white/[0.05] border border-white/10 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-[#1254ff] focus:ring-2 focus:ring-[#1254ff]/25 transition"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-xs font-medium text-slate-300 block mb-1.5">Moneda</label>
                      <select
                        value={defaultCurrency}
                        onChange={(e) => setDefaultCurrency(e.target.value)}
                        className="w-full px-3 py-2.5 text-xs bg-[#171033] border border-white/10 rounded-xl text-white focus:outline-none focus:border-[#1254ff]"
                      >
                        <option value="CRC">₡ Colones (CRC)</option>
                        <option value="USD">$ Dólares (USD)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-300 block mb-1.5">Impuesto</label>
                      <select
                        value={defaultTaxMode}
                        onChange={(e) => setDefaultTaxMode(e.target.value)}
                        className="w-full px-3 py-2.5 text-xs bg-[#171033] border border-white/10 rounded-xl text-white focus:outline-none focus:border-[#1254ff]"
                      >
                        <option value="IVA_INCLUIDO">IVA 13% Incluido</option>
                        <option value="DESGLOSADO">IVA 13% Desglosado</option>
                        <option value="EXONERADO">Exonerado (0%)</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="text-xs font-medium text-slate-300 block mb-1.5">
                  Correo electrónico
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="correo@tuempresa.com"
                    className="w-full pl-10 pr-3 py-2.5 text-sm bg-white/[0.05] border border-white/10 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-[#1254ff] focus:ring-2 focus:ring-[#1254ff]/25 transition"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-300 block mb-1.5">
                  Contraseña {mode === "register" ? "(mín. 6 caracteres)" : ""}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={mode === "register" ? 6 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full pl-10 pr-10 py-2.5 text-sm bg-white/[0.05] border border-white/10 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-[#1254ff] focus:ring-2 focus:ring-[#1254ff]/25 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition"
                    tabIndex={-1}
                    title={showPassword ? "Ocultar contraseña" : "Ver contraseña"}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {mode === "login" && (
                <div className="flex items-center justify-between text-xs pt-0.5">
                  <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="rounded border-white/20 bg-white/10 accent-[#1254ff]"
                    />
                    Recordarme
                  </label>
                  <a
                    href="mailto:soporte@impulsacrm.com?subject=Recuperar%20acceso%20Impulsa%20CRM"
                    className="text-[#9dbbff] hover:text-white transition font-medium"
                  >
                    ¿Olvidaste tu contraseña?
                  </a>
                </div>
              )}

              {error && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs font-medium text-rose-200">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 mt-1 bg-gradient-to-r from-[#1254ff] via-[#0070c0] to-[#3b82f6] hover:brightness-110 text-white font-bold text-sm rounded-xl shadow-[0_10px_30px_rgba(18,84,255,0.35)] flex items-center justify-center gap-2 transition disabled:opacity-60"
              >
                {loading
                  ? mode === "register"
                    ? "Creando tu espacio..."
                    : "Verificando..."
                  : mode === "register"
                  ? "Crear cuenta y entrar al CRM"
                  : "Entrar al CRM"}
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

            <div className="text-center text-xs text-slate-400 pt-1">
              {mode === "login" ? (
                <>
                  ¿Nuevo en Impulsa CRM?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("register");
                      setError("");
                    }}
                    className="text-white font-semibold hover:text-[#7cc4ff] transition"
                  >
                    Crear una cuenta
                  </button>
                </>
              ) : (
                <>
                  ¿Ya tienes una cuenta?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setError("");
                    }}
                    className="text-white font-semibold hover:text-[#7cc4ff] transition"
                  >
                    Iniciar sesión
                  </button>
                </>
              )}
            </div>

            <div className="pt-3 border-t border-white/[0.08] flex items-center justify-center gap-1.5 text-[11px] text-slate-400 text-center">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              Datos, proformas, WhatsApp e IA 100% privados por compañía
            </div>
          </div>
        </section>
      </main>

      {/* Minimalist Footer */}
      <footer className="relative z-10 w-full max-w-7xl mx-auto px-6 sm:px-10 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>
          © {new Date().getFullYear()} {hasCustomLogo ? `${displayBrandName} · Impulsado por Impulsa CRM` : "Impulsa CRM · Plataforma Multiempresa."}
        </span>
        <div className="flex items-center gap-4">
          {hasCustomLogo && !workspaceParam && (
            <button
              type="button"
              onClick={() => {
                setCustomBrand(null);
                try {
                  localStorage.removeItem("impulsa_login_brand");
                } catch {
                  // ignore
                }
              }}
              className="hover:text-slate-300 transition"
            >
              Ver logo Impulsa
            </button>
          )}
          <span>Privacidad garantizada</span>
          <span>·</span>
          <span>Español (CR)</span>
        </div>
      </footer>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#0c071e] text-slate-300 text-sm">
          Cargando acceso...
        </div>
      }
    >
      <LoginFormInner />
    </Suspense>
  );
}
