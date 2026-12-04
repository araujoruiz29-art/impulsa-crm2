"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Kanban,
  FileText,
  Package,
  MessageSquare,
  Bot,
  Settings,
  Menu,
  X,
  PlusCircle,
  Calendar,
  BellRing,
  BookOpen,
  Search,
  ChevronDown,
  Building2,
  Check,
  Plus,
  LogOut,
  FileQuestion,
  Megaphone,
  Smartphone,
  Volume2,
  VolumeX,
  Lock,
  BedDouble,
  CalendarCheck2,
  ExternalLink,
  Globe,
  Sparkles,
  Star,
  Receipt,
  Briefcase,
  BarChart3,
  LifeBuoy,
  SlidersHorizontal,
  Mail,
  Crown,
  Sun,
  Moon,
} from "lucide-react";
import { EmberAssistant } from "@/components/EmberAssistant";
import { WhatsAppSoftphone } from "@/components/WhatsAppSoftphone";
import { StaySuiteLogo } from "@/components/StaySuiteLogo";
import { requiredModuleForRoute, type ModuleKey, type PlanCode } from "@/lib/plans";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function playLiveAlertChime() {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [784, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.linearRampToValueAtTime(0.18, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.3);
    });
    setTimeout(() => ctx.close().catch(() => {}), 700);
  } catch {
    // Ignore autoplay restriction until user interacts
  }
}

interface WorkspaceSummary {
  id: string;
  brandName: string;
  companyName: string;
  primaryColor: string;
  accentColor: string;
  logoPath: string;
  defaultCurrency: string;
  defaultTaxMode: string;
  defaultSeller: string;
  plan?: PlanCode;
  trialDaysLeft?: number | null;
  enabledModules?: ModuleKey[];
  clientsCount: number;
  quotesCount: number;
}

const NAV_GROUPS = [
  {
    title: "PRINCIPAL",
    items: [
      { href: "/", label: "Resumen", icon: LayoutDashboard },
      { href: "/bandeja", label: "Conversaciones", icon: MessageSquare, badgeKey: "unread" as const },
      { href: "/avisos", label: "Avisos al vendedor", icon: BellRing, badgeKey: "alerts" as const },
      { href: "/agenda", label: "Agenda y tareas", icon: Calendar },
    ],
  },
  {
    title: "VENTAS Y CRM",
    items: [
      { href: "/clientes", label: "Leads y Contactos", icon: Users },
      { href: "/cuentas", label: "Cuentas · Empresas", icon: Building2 },
      { href: "/embudo", label: "Ventas · Kanban", icon: Kanban },
      { href: "/negocios", label: "Acuerdos · Deals", icon: Briefcase },
      { href: "/cotizaciones", label: "Cotizaciones PDF", icon: FileText },
      { href: "/catalogo", label: "Catálogo e inventario", icon: Package },
    ],
  },
  {
    title: "MARKETING Y ANÁLISIS",
    items: [
      { href: "/campanas", label: "Campañas WA y 1-7-90", icon: Megaphone },
      { href: "/email-marketing", label: "Email Marketing", icon: Mail },
      { href: "/soporte", label: "Soporte y Tickets", icon: LifeBuoy },
      { href: "/reportes", label: "Reportes BI y Pronóstico", icon: BarChart3 },
    ],
  },
  {
    title: "IA Y SISTEMA",
    items: [
      { href: "/automatizaciones", label: "Agente IA y reglas", icon: Bot },
      { href: "/conocimiento", label: "Conocimiento y docs", icon: BookOpen },
      { href: "/personalizacion", label: "Personalización y Blueprint", icon: SlidersHorizontal },
      { href: "/configuracion", label: "Conexiones y empresa", icon: Settings },
      { href: "/manual", label: "Manual de uso", icon: FileQuestion },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

const HOTEL_GROUP_TITLES: Record<string, string> = {
  "PRINCIPAL": "RECEPCIÓN Y RESERVAS",
  "VENTAS Y CRM": "HUÉSPEDES, HABITACIONES Y VOUCHERS",
  "MARKETING Y ANÁLISIS": "CAMPAÑAS, SOPORTE Y ROI",
  "IA Y SISTEMA": "EMBER AI Y CANALES",
};

const HOTEL_NAV_OVERRIDES: Record<string, { label: string; href?: string; icon?: typeof LayoutDashboard }> = {
  "/": { label: "Dashboard ROI Hotel" },
  "/bandeja": { label: "Bandeja Omnicanal" },
  "/avisos": { label: "Alertas de Recepción" },
  "/embudo": { label: "CRM Reservas" },
  "/clientes": { label: "Huéspedes y Viajeros" },
  "/agenda": { label: "Calendario & iCal", href: "/stay/calendario" },
  "/cotizaciones": { label: "Reservas & Vouchers", href: "/stay/reservas", icon: CalendarCheck2 },
  "/catalogo": { label: "Habitaciones y Tarifas", href: "/stay/habitaciones", icon: BedDouble },
  "/conocimiento": { label: "AI Data Hub (Hotel)" },
  "/campanas": { label: "Campañas WhatsApp" },
  "/automatizaciones": { label: "Automatizaciones 24/7" },
  "/configuracion": { label: "Ember AI & Canales" },
  "/manual": { label: "Guía del Hotel" },
};

const COLOR_PRESETS = [
  { name: "Índigo Impulsa", value: "#1E1046" },
  { name: "Azul Corporativo", value: "#0070C0" },
  { name: "Esmeralda", value: "#065F46" },
  { name: "Borgoña", value: "#881337" },
  { name: "Grafito", value: "#0F172A" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [newWsOpen, setNewWsOpen] = useState(false);
  const [creatingWs, setCreatingWs] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [liveToast, setLiveToast] = useState("");
  const lastAlertRef = React.useRef<{ alerts: number; unread: number } | null>(null);
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);

  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [activeWsId, setActiveWsId] = useState("default");
  const [currentUserName, setCurrentUserName] = useState("");
  const [userRole, setUserRole] = useState<string>("");

  const [newWsForm, setNewWsForm] = useState({
    brandName: "",
    companyName: "",
    primaryColor: "#1E1046",
    accentColor: "#0070C0",
    defaultCurrency: "CRC",
    defaultTaxMode: "IVA_INCLUIDO",
    defaultSeller: "Asesor",
  });

  const [status, setStatus] = useState({
    alerts: 0,
    unread: 0,
    whatsappConnected: false,
    emailConnected: false,
    aiConnected: false,
  });

  const loadShellData = async () => {
    try {
      const [wsRes, dashRes] = await Promise.all([
        fetch("/api/workspaces"),
        fetch("/api/dashboard"),
      ]);
      if (wsRes.status === 401 || dashRes.status === 401) {
        window.location.href = "/login";
        return;
      }
      const [wsData, dashData] = await Promise.all([wsRes.json(), dashRes.json()]);
      if (wsData?.workspaces) {
        setWorkspaces(wsData.workspaces);
        setActiveWsId(wsData.activeWorkspaceId || "default");
        if (typeof wsData.userName === "string") setCurrentUserName(wsData.userName);
        if (typeof wsData.role === "string") setUserRole(wsData.role);
        const active = wsData.workspaces.find(
          (w: WorkspaceSummary) => w.id === (wsData.activeWorkspaceId || "default")
        );
        if (active && typeof document !== "undefined") {
          document.documentElement.style.setProperty("--brand-primary", active.primaryColor || "#1E1046");
          document.documentElement.style.setProperty("--brand-accent", active.accentColor || "#0070C0");
        }
      }
      if (dashData?.kpis) {
        const nextAlerts = dashData.kpis.openAlertsCount || 0;
        const nextUnread = dashData.kpis.unreadMessages || 0;
        if (lastAlertRef.current) {
          const newHotAlert = nextAlerts > lastAlertRef.current.alerts;
          const newMsg = nextUnread > lastAlertRef.current.unread;
          if (newHotAlert || newMsg) {
            const msg = newHotAlert
              ? `🔥 ¡Nuevo Aviso al Vendedor! Tienes ${nextAlerts} clientes calientes listos para cerrar.`
              : `💬 Nuevo mensaje recibido en tu Bandeja (${nextUnread} sin leer).`;
            setLiveToast(msg);
            if (soundEnabled) playLiveAlertChime();
            if (typeof Notification !== "undefined" && Notification.permission === "granted") {
              try {
                new Notification("impulsa CRM", { body: msg, icon: "/brand/impulsa-symbol.svg" });
              } catch {
                // ignore
              }
            }
          }
        }
        lastAlertRef.current = { alerts: nextAlerts, unread: nextUnread };
        setStatus({
          alerts: nextAlerts,
          unread: nextUnread,
          whatsappConnected: Boolean(dashData.connections?.whatsappConnected),
          emailConnected: Boolean(dashData.connections?.emailConnected),
          aiConnected: Boolean(dashData.connections?.aiConnected),
        });
      }
    } catch {
      // Ignore transient load error
    }
  };

  const isPublicClientPage =
    pathname === "/login" ||
    pathname === "/privacidad" ||
    pathname === "/eliminacion-datos" ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname.startsWith("/proforma/") ||
    pathname.startsWith("/tienda/") ||
    pathname.startsWith("/agendar/") ||
    pathname.startsWith("/hotel/") ||
    pathname.startsWith("/hotel-widget/");

  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {});
    }
    const savedSound = localStorage.getItem("impulsa_sound_alerts");
    if (savedSound === "0") setSoundEnabled(false);

    const isDarkActive = document.documentElement.classList.contains("dark");
    setTheme(isDarkActive ? "dark" : "light");

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", next === "dark");
    }
    try {
      localStorage.setItem("impulsa_theme", next);
    } catch {
      // ignore storage quota errors
    }
  };

  useEffect(() => {
    if (isPublicClientPage) return;
    loadShellData();
    const timer = setInterval(() => {
      loadShellData();
    }, 30000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, soundEnabled]);

  if (isPublicClientPage) {
    return <>{children}</>;
  }

  const activeWs = workspaces.find((w) => w.id === activeWsId) || workspaces[0];
  const enabledModules = activeWs?.enabledModules;
  const isHotelMode = Boolean(enabledModules?.includes("hotel_mode"));
  const isFeEnabled = Boolean(enabledModules?.includes("fe_cr_44"));
  const requiredMod = requiredModuleForRoute(pathname);
  const currentRouteLocked = Boolean(
    requiredMod && enabledModules && !enabledModules.includes(requiredMod.key)
  );
  const voipEnabled = !enabledModules || enabledModules.includes("voip");
  const aiEnabledForPlan = !enabledModules || enabledModules.includes("ai_agent");
  const currentNav =
    ALL_ITEMS.find((i) => {
      const targetHref = (isHotelMode && HOTEL_NAV_OVERRIDES[i.href]?.href) || i.href;
      return targetHref === "/" ? pathname === "/" : pathname.startsWith(targetHref);
    }) || ALL_ITEMS[0];
  const currentNavLabel =
    (isHotelMode && HOTEL_NAV_OVERRIDES[currentNav.href]?.label) || currentNav.label;

  const switchWorkspace = async (workspaceId: string) => {
    setSwitcherOpen(false);
    if (workspaceId === activeWsId) return;
    await fetch("/api/workspaces", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId }),
    });
    window.location.reload();
  };

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWsForm.brandName.trim()) return;
    setCreatingWs(true);
    try {
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newWsForm),
      });
      if (res.ok) {
        setNewWsOpen(false);
        window.location.reload();
      }
    } finally {
      setCreatingWs(false);
    }
  };

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!globalSearch.trim()) return;
    router.push(`/clientes`);
  };

  const displayUserName = currentUserName || activeWs?.defaultSeller || (isHotelMode ? "Recepción" : "Usuario");
  const initials = displayUserName
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className={`min-h-screen flex transition-colors duration-150 ${
        isHotelMode
          ? "bg-[#F7F8FC] text-slate-900"
          : "crm-workspace bg-[var(--surface-canvas)] text-[var(--ink-primary)]"
      }`}
    >
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Left Sidebar (Impulsa Linear/Attio refined layout OR StaySuite dark hospitality theme) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[252px] flex flex-col transition-transform lg:translate-x-0 lg:static ${
          isHotelMode
            ? "bg-slate-950 text-slate-200 border-r border-white/10"
            : "bg-white dark:bg-[#111114] border-r border-zinc-200/85 dark:border-zinc-800/90"
        } ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        {/* Brand Header: StaySuite Luxury Emblem vs Impulsa CRM */}
        {isHotelMode ? (
          <>
            <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
              <Link href="/" onClick={() => setMobileOpen(false)} aria-label="STAY SUITE CRM-AI">
                <StaySuiteLogo size="sm" variant="light" showTagline />
              </Link>
              <button
                className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
                onClick={() => setMobileOpen(false)}
                aria-label="Cerrar menú"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-3.5 py-3 border-b border-white/10">
              <div className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-cyan-300 font-bold">
                  <span className="flex items-center gap-1">
                    <Building2 className="w-3 h-3" /> Propiedad Activa
                  </span>
                  <span className="flex items-center text-amber-300">
                    <Star className="w-2.5 h-2.5 fill-amber-300 mr-0.5" />
                    Hotel
                  </span>
                </div>
                <div className="text-xs font-extrabold text-white truncate">
                  {activeWs?.brandName || "Hotel"}
                </div>
                <div className="flex items-center justify-between text-[10px] pt-0.5">
                  <span className="text-slate-400 flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    Ember AI 24/7
                  </span>
                  <span className="text-[#C8B595] font-bold">0% Comisión OTA</span>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="px-4 h-14 border-b border-zinc-200/80 dark:border-zinc-800/90 flex items-center justify-between shrink-0">
            <Link
              href="/"
              className="flex items-center gap-2.5 select-none group"
              onClick={() => setMobileOpen(false)}
              aria-label="impulsa CRM"
            >
              <div className="w-8 h-8 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 flex items-center justify-center shadow-2xs group-hover:border-zinc-300 dark:group-hover:border-zinc-700 transition">
                <Image
                  src="/brand/impulsa-symbol.svg"
                  alt=""
                  width={22}
                  height={22}
                  priority
                  className="w-[22px] h-[22px] object-contain block"
                />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="font-display font-bold text-[18px] leading-none tracking-[-0.03em] text-[#22115d] dark:text-zinc-50">
                  impulsa
                </span>
                <span className="text-[9px] font-bold tracking-[0.18em] px-1.5 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 uppercase">
                  CRM
                </span>
              </div>
            </Link>
            <button
              className="lg:hidden p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              onClick={() => setMobileOpen(false)}
              aria-label="Cerrar menú"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Sidebar Search */}
        <div className="px-3 pt-3 pb-1.5">
          <form onSubmit={handleGlobalSearch} className="relative group">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder={isHotelMode ? "Buscar huésped o reserva..." : "Buscar contacto o deal..."}
              className={`w-full pl-8 pr-11 py-1.5 text-xs rounded-lg focus:outline-none focus:ring-2 transition ${
                isHotelMode
                  ? "bg-slate-900 border border-white/15 text-white placeholder:text-slate-400 focus:ring-cyan-400/40"
                  : "bg-zinc-50/90 dark:bg-zinc-900/90 border border-zinc-200/80 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:bg-white dark:focus:bg-zinc-900 focus:border-zinc-300 dark:focus:border-zinc-700 focus:ring-indigo-500/15"
              }`}
            />
            {!isHotelMode && (
              <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-medium text-zinc-400 dark:text-zinc-500 bg-white dark:bg-zinc-800/80 border border-zinc-200/80 dark:border-zinc-700/80 rounded absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none">
                ⌘K
              </kbd>
            )}
          </form>
        </div>

        {/* Grouped Navigation */}
        <nav className="flex-1 px-2.5 py-2 space-y-4 overflow-y-auto">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <div
                className={`px-2.5 mb-1 text-[10px] font-semibold tracking-[0.08em] uppercase ${
                  isHotelMode ? "text-[#C8B595]/80" : "text-zinc-400 dark:text-zinc-500"
                }`}
              >
                {isHotelMode ? HOTEL_GROUP_TITLES[group.title] || group.title : group.title}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const hotelOverride = isHotelMode ? HOTEL_NAV_OVERRIDES[item.href] : undefined;
                  const Icon = hotelOverride?.icon || item.icon;
                  const itemLabel = hotelOverride?.label || item.label;
                  const targetHref = hotelOverride?.href || item.href;
                  const active =
                    targetHref === "/" ? pathname === "/" : pathname.startsWith(targetHref);
                  const badgeCount =
                    "badgeKey" in item && item.badgeKey === "alerts"
                      ? status.alerts
                      : "badgeKey" in item && item.badgeKey === "unread"
                      ? status.unread
                      : 0;

                  const itemReqMod = requiredModuleForRoute(targetHref);
                  const itemLocked = Boolean(
                    itemReqMod && enabledModules && !enabledModules.includes(itemReqMod.key)
                  );
                  return (
                    <Link
                      key={item.href}
                      href={targetHref}
                      onClick={() => setMobileOpen(false)}
                      style={
                        !isHotelMode && active
                          ? {
                              backgroundColor: "var(--brand-soft)",
                              color: theme === "dark" ? "#fafafa" : "var(--brand-primary)",
                            }
                          : undefined
                      }
                      className={`relative flex items-center justify-between gap-2 px-2.5 py-[7px] rounded-lg text-[13px] transition-colors ${
                        isHotelMode
                          ? active
                            ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-bold shadow-md shadow-indigo-900/40"
                            : itemLocked
                            ? "text-slate-500 font-medium hover:bg-white/5"
                            : "text-slate-300 font-medium hover:bg-white/10 hover:text-white"
                          : active
                          ? "font-semibold"
                          : itemLocked
                          ? "text-zinc-400 dark:text-zinc-600 font-medium hover:bg-zinc-100/60 dark:hover:bg-zinc-800/40"
                          : "text-zinc-600 dark:text-zinc-400 font-medium hover:bg-zinc-100/80 dark:hover:bg-zinc-800/70 hover:text-zinc-950 dark:hover:text-zinc-100"
                      }`}
                    >
                      {!isHotelMode && active && (
                        <span
                          className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full"
                          style={{
                            backgroundColor:
                              theme === "dark" ? "var(--brand-accent)" : "var(--brand-primary)",
                          }}
                        />
                      )}
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className="w-[15px] h-[15px] shrink-0"
                          style={
                            isHotelMode
                              ? active
                                ? { color: "#ffffff" }
                                : "badgeKey" in item && item.badgeKey === "alerts" && badgeCount > 0
                                ? { color: "#fb7185" }
                                : { color: "#94a3b8" }
                              : active
                              ? {
                                  color:
                                    theme === "dark" ? "var(--brand-accent)" : "var(--brand-primary)",
                                }
                              : "badgeKey" in item && item.badgeKey === "alerts" && badgeCount > 0
                              ? { color: "#e11d48" }
                              : undefined
                          }
                        />
                        <span className="truncate">{itemLabel}</span>
                      </span>
                      {itemLocked ? (
                        <Lock className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-600 shrink-0" />
                      ) : (
                        badgeCount > 0 && (
                          <span
                            className={`text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-full leading-none ${
                              "badgeKey" in item && item.badgeKey === "alerts"
                                ? "bg-rose-600 text-white"
                                : isHotelMode
                                ? "bg-cyan-400 text-slate-950"
                                : "bg-zinc-900 dark:bg-indigo-500 text-white"
                            }`}
                          >
                            {badgeCount}
                          </span>
                        )
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
          {isFeEnabled && (
            <div>
              <div
                className={`px-2.5 mb-1 text-[10px] font-semibold tracking-[0.08em] uppercase ${
                  isHotelMode ? "text-[#C8B595]/80" : "text-zinc-400 dark:text-zinc-500"
                }`}
              >
                HACIENDA COSTA RICA
              </div>
              <Link
                href="/facturacion"
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 px-2.5 py-[7px] rounded-lg text-[13px] transition-colors ${
                  pathname.startsWith("/facturacion")
                    ? isHotelMode
                      ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-bold"
                      : "bg-sky-50 dark:bg-sky-500/15 text-[#0070C0] dark:text-sky-300 font-semibold"
                    : isHotelMode
                    ? "text-slate-300 font-medium hover:bg-white/10 hover:text-white"
                    : "text-zinc-600 dark:text-zinc-400 font-medium hover:bg-zinc-100/80 dark:hover:bg-zinc-800/70 hover:text-zinc-950 dark:hover:text-zinc-100"
                }`}
              >
                <Receipt className="w-[15px] h-[15px] shrink-0" />
                <span>Facturación CR 4.4</span>
              </Link>
            </div>
          )}
        </nav>

        {/* Sidebar Footer: Hotel quick links only (status & account moved to top-right menu) */}
        {isHotelMode && (
          <div className="p-3.5 border-t border-white/10 bg-slate-950 space-y-1.5">
            <a
              href={`/hotel/${encodeURIComponent(activeWsId)}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-300/30 px-3 py-2 text-[11px] font-bold text-amber-200 transition"
            >
              <span className="flex items-center gap-2">
                <Globe className="w-3.5 h-3.5 text-amber-300" />
                Sitio Web del Hotel
              </span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href={`/hotel-widget/${encodeURIComponent(activeWsId)}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 px-3 py-2 text-[11px] font-bold text-cyan-200 transition"
            >
              <span className="flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                Probar Webchat Ember
              </span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}
      </aside>

      {/* Main Content Area with Top Header Bar */}
      <div className="flex-1 flex flex-col min-w-0">
        <header
          className={`sticky top-0 z-20 backdrop-blur-md px-4 md:px-6 h-14 flex items-center justify-between gap-3 border-b ${
            isHotelMode
              ? "bg-white/95 border-slate-200/90"
              : "bg-white/85 dark:bg-[#111114]/85 border-zinc-200/80 dark:border-zinc-800/90"
          }`}
        >
          {/* Left: Mobile Menu + Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              aria-label="Abrir menú"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-zinc-400 dark:text-zinc-500 truncate">
              <span className="hidden sm:inline font-medium">
                {isHotelMode ? "Propiedad Hotelera" : activeWs?.brandName || "Espacio de trabajo"}
              </span>
              <span className="hidden sm:inline text-zinc-300 dark:text-zinc-700">/</span>
              <span className="font-display font-semibold text-zinc-900 dark:text-zinc-50 text-sm tracking-tight truncate">
                {currentNavLabel}
              </span>
              {isHotelMode && (
                <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950 text-[#C8B595] text-[10px] font-black tracking-wide">
                  🏨 STAYSUITE
                </span>
              )}
            </div>
          </div>

          {/* Right: PWA Install + Theme Toggle + Live Alerts Toggle + Multi-company Workspace Switcher */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {installPrompt && (
              <button
                type="button"
                onClick={async () => {
                  await installPrompt.prompt();
                  const choice = await installPrompt.userChoice;
                  if (choice.outcome === "accepted") setInstallPrompt(null);
                }}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 border border-indigo-200 dark:border-indigo-500/30 text-[#22115d] dark:text-indigo-300 text-xs font-semibold transition"
                title="Instala impulsa CRM como app en tu celular o computadora"
              >
                <Smartphone className="w-3.5 h-3.5" />
                Instalar App
              </button>
            )}

            {/* Optional Light / Dark Mode Selector (disabled in Hotel Mode) */}
            {!isHotelMode && (
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200/90 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-xs font-medium transition"
                title={theme === "dark" ? "Cambiar a Modo Claro" : "Cambiar a Modo Oscuro"}
                aria-label={theme === "dark" ? "Cambiar a Modo Claro" : "Cambiar a Modo Oscuro"}
              >
                {theme === "dark" ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    <span className="hidden md:inline">Claro</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-zinc-500" />
                    <span className="hidden md:inline">Oscuro</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                localStorage.setItem("impulsa_sound_alerts", next ? "1" : "0");
                if (next) {
                  playLiveAlertChime();
                  if (typeof Notification !== "undefined" && Notification.permission === "default") {
                    Notification.requestPermission().catch(() => {});
                  }
                }
              }}
              className={`p-1.5 rounded-lg border text-xs transition ${
                soundEnabled
                  ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25"
                  : "bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
              title={
                soundEnabled
                  ? "Alertas con sonido activadas (clic para silenciar)"
                  : "Alertas silenciadas (clic para activar sonido y notificaciones)"
              }
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            {/* Workspace Switcher Dropdown (Impulsa signature) */}
            <div className="relative">
              <button
                onClick={() => setSwitcherOpen(!switcherOpen)}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800/80 text-xs font-semibold text-zinc-800 dark:text-zinc-100 transition shadow-2xs"
              >
                {activeWs?.logoPath ? (
                  <img
                    src={activeWs.logoPath}
                    alt={activeWs.brandName}
                    className="h-4 w-auto max-w-[68px] object-contain shrink-0"
                  />
                ) : (
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 ring-2 ring-white/20"
                    style={{ backgroundColor: activeWs?.primaryColor || "#1E1046" }}
                  />
                )}
                <span className="max-w-[130px] sm:max-w-[180px] truncate">
                  {activeWs?.brandName || "Mi Empresa"}
                </span>
                <span className="hidden lg:inline text-[11px] font-normal text-zinc-400 dark:text-zinc-500 tabular-nums">
                  · {activeWs?.clientsCount ?? 0} contactos
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
              </button>

              {switcherOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setSwitcherOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-72 max-h-[calc(100vh-5rem)] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-xl z-40 p-2 space-y-1">
                    <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Empresas ({workspaces.length})
                    </div>
                    {workspaces.map((ws) => {
                      const isCurrent = ws.id === activeWsId;
                      return (
                        <button
                          key={ws.id}
                          onClick={() => switchWorkspace(ws.id)}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left transition ${
                            isCurrent ? "bg-slate-100" : "hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs font-bold shrink-0"
                              style={{ backgroundColor: ws.primaryColor || "#1E1046" }}
                            >
                              {ws.brandName.slice(0, 2).toUpperCase()}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 truncate">
                                {ws.brandName}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {ws.clientsCount} contactos · {ws.quotesCount} proformas
                              </div>
                            </div>
                          </div>
                          {isCurrent && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                        </button>
                      );
                    })}
                    {userRole === "SUPERADMIN" && (
                      <div className="pt-1 mt-1 border-t border-slate-100 space-y-1">
                        <Link
                          href="/admin"
                          onClick={() => setSwitcherOpen(false)}
                          className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-extrabold bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-200/80 transition"
                        >
                          <span className="flex items-center gap-2">
                            <Crown className="w-4 h-4 text-amber-600" />
                            Consola SuperAdmin
                          </span>
                          <span className="text-[10px] font-bold text-amber-700">/admin</span>
                        </Link>
                        <button
                          onClick={() => {
                            setSwitcherOpen(false);
                            setNewWsOpen(true);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-bold text-indigo-900 hover:bg-indigo-50 transition"
                        >
                          <Plus className="w-4 h-4" />
                          Crear nueva empresa
                        </button>
                      </div>
                    )}

                    {/* Plan & Connection Status */}
                    <div className="pt-2 mt-1 border-t border-slate-100 px-1.5 space-y-2">
                      {activeWs?.plan && (
                        <div className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg border bg-indigo-50/80 border-indigo-100 text-[#1e1046] text-[10px] font-extrabold">
                          <span>
                            {activeWs.plan === "PRUEBA"
                              ? "🧪 MODO PRUEBA"
                              : activeWs.plan === "BASICO"
                              ? "📦 PLAN BÁSICO"
                              : activeWs.plan === "PRO"
                              ? "⚡ PLAN PRO"
                              : "👑 ENTERPRISE"}
                          </span>
                          {activeWs.plan === "PRUEBA" &&
                            activeWs.trialDaysLeft !== null &&
                            activeWs.trialDaysLeft !== undefined && (
                              <span className="text-amber-700">
                                {Math.max(0, activeWs.trialDaysLeft)}d
                              </span>
                            )}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-1">
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md font-semibold bg-emerald-100 text-emerald-800">
                          Nube PG
                        </span>
                        <Link
                          href="/configuracion"
                          onClick={() => setSwitcherOpen(false)}
                          className={`text-[10px] px-1.5 py-0.5 rounded-md font-semibold ${
                            status.whatsappConnected
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          WA {status.whatsappConnected ? "Activo" : "Local"}
                        </Link>
                        <Link
                          href="/configuracion"
                          onClick={() => setSwitcherOpen(false)}
                          className={`text-[10px] px-1.5 py-0.5 rounded-md font-semibold ${
                            status.emailConnected
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          Mail {status.emailConnected ? "Activo" : "Local"}
                        </Link>
                        <Link
                          href="/configuracion"
                          onClick={() => setSwitcherOpen(false)}
                          className={`text-[10px] px-1.5 py-0.5 rounded-md font-semibold ${
                            status.aiConnected
                              ? "bg-purple-100 text-purple-800"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          IA {status.aiConnected ? "API" : "Local"}
                        </Link>
                      </div>
                    </div>

                    {/* User Profile & Logout */}
                    <div className="pt-2 mt-1 border-t border-slate-100 px-1.5 pb-1 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                          style={{ backgroundColor: isHotelMode ? "#4F46E5" : "var(--brand-primary)" }}
                        >
                          {initials}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-800 truncate">
                            {displayUserName}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate">
                            {activeWs?.defaultCurrency === "USD" ? "$ USD · IVA 13%" : "₡ Colones · IVA 13%"}
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={async () => {
                          await fetch("/api/auth/logout", { method: "POST" });
                          window.location.href = "/login";
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                        title="Cerrar sesión"
                      >
                        <LogOut className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 lg:p-7 max-w-[1600px] w-full mx-auto">
          {currentRouteLocked && requiredMod ? (
            <div className="max-w-lg mx-auto mt-14 bg-white rounded-3xl border border-slate-200 shadow-sm p-8 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-[#1e1046] flex items-center justify-center mx-auto">
                <Lock className="w-7 h-7" />
              </div>
              <h1 className="text-xl font-black text-slate-900">
                Módulo «{requiredMod.label}» bloqueado en tu plan actual
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                {requiredMod.description}
              </p>
              <div className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold">
                Plan actual: {activeWs?.plan || "BÁSICO"}
              </div>
              <p className="text-xs text-slate-500">
                Contacta a tu asesor de <strong>impulsa CRM</strong> para activar este módulo o subir a Plan PRO / Enterprise.
              </p>
              <Link
                href="/"
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#1e1046] hover:bg-indigo-950 text-white text-xs font-extrabold"
              >
                Volver al Resumen
              </Link>
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Modal: Create New Company Workspace (SUPERADMIN only) */}
      {userRole === "SUPERADMIN" && newWsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-indigo-900" />
                Crear Nueva Empresa (Multiempresa)
              </h2>
              <button onClick={() => setNewWsOpen(false)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Cada empresa tiene sus propios clientes, catálogo, proformas PDF, bandeja, Agente IA, logo y color de marca independientes.
            </p>
            <form onSubmit={handleCreateWorkspace} className="space-y-3 text-sm">
              <div>
                <label className="text-xs font-semibold text-slate-600">Nombre comercial *</label>
                <input
                  required
                  value={newWsForm.brandName}
                  onChange={(e) => setNewWsForm({ ...newWsForm, brandName: e.target.value })}
                  placeholder="Ej. Estudio Norte, Consultora Global..."
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Razón social</label>
                <input
                  value={newWsForm.companyName}
                  onChange={(e) => setNewWsForm({ ...newWsForm, companyName: e.target.value })}
                  placeholder="Opcional (para Factura Proforma)"
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Moneda</label>
                  <select
                    value={newWsForm.defaultCurrency}
                    onChange={(e) => setNewWsForm({ ...newWsForm, defaultCurrency: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="CRC">₡ Colones (CRC)</option>
                    <option value="USD">$ Dólares (USD)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Impuesto</label>
                  <select
                    value={newWsForm.defaultTaxMode}
                    onChange={(e) => setNewWsForm({ ...newWsForm, defaultTaxMode: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="IVA_INCLUIDO">IVA 13% Incluido</option>
                    <option value="DESGLOSADO">IVA 13% Desglosado</option>
                    <option value="EXONERADO">Exonerado (0%)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                  Color principal de marca
                </label>
                <div className="flex items-center gap-2 flex-wrap">
                  {COLOR_PRESETS.map((cp) => (
                    <button
                      type="button"
                      key={cp.value}
                      onClick={() => setNewWsForm({ ...newWsForm, primaryColor: cp.value })}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium ${
                        newWsForm.primaryColor === cp.value
                          ? "border-slate-900 bg-slate-50 font-bold"
                          : "border-slate-200"
                      }`}
                    >
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: cp.value }} />
                      {cp.name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewWsOpen(false)}
                  className="px-4 py-2 text-xs font-semibold border border-slate-200 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creatingWs}
                  className="btn-brand px-5 py-2 text-xs font-bold rounded-xl"
                >
                  {creatingWs ? "Creando..." : "Crear y cambiar a empresa"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Live Alert Toast Banner */}
      {liveToast && (
        <div className="fixed top-16 right-4 z-50 max-w-sm bg-[#1e1046] text-white px-4 py-3 rounded-2xl shadow-2xl border border-indigo-400/40 flex items-center gap-3 text-xs">
          <span className="flex-1 font-semibold leading-snug">{liveToast}</span>
          <button
            type="button"
            onClick={() => {
              setLiveToast("");
              router.push("/bandeja");
            }}
            className="px-2.5 py-1 rounded-lg bg-amber-400 text-[#1e1046] font-extrabold shrink-0"
          >
            Ver
          </button>
          <button
            type="button"
            onClick={() => setLiveToast("")}
            className="text-white/70 hover:text-white font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Global WhatsApp Business Calling VoIP Softphone (WebRTC) */}
      {voipEnabled && <WhatsAppSoftphone />}

      {/* Global In-App AI Help Agent: Ember */}
      {aiEnabledForPlan && <EmberAssistant />}
    </div>
  );
}
