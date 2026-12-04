// Centralized SaaS Plan Presets & Per-Company Toggleable Module Entitlements

export type PlanCode = "PRUEBA" | "BASICO" | "PRO" | "ENTERPRISE";

export type ModuleKey =
  | "inbox"
  | "kanban"
  | "quotes"
  | "store_booking"
  | "ai_agent"
  | "campaigns"
  | "team_sla"
  | "voip"
  | "integrations_api"
  | "radar_audit"
  | "hotel_mode"
  | "fe_cr_44";

export interface ModuleDefinition {
  key: ModuleKey;
  label: string;
  shortLabel: string;
  description: string;
  routes: string[];
  isVertical?: boolean;
}

export const CRM_MODULES: ModuleDefinition[] = [
  {
    key: "inbox",
    label: "Bandeja Omnicanal",
    shortLabel: "Bandeja",
    description: "WhatsApp, Correo SMTP/IMAP, IG/FB, notas internas y rápidas (/).",
    routes: ["/bandeja"],
  },
  {
    key: "kanban",
    label: "Ventas Kanban, Cuentas, Acuerdos, Soporte y BI",
    shortLabel: "Kanban & CRM",
    description: "Embudo visual, cuentas, acuerdos, clientes, soporte SLA, BI y personalización.",
    routes: ["/embudo", "/clientes", "/cuentas", "/negocios", "/soporte", "/reportes", "/personalizacion", "/avisos", "/agenda"],
  },
  {
    key: "quotes",
    label: "Cotizaciones PDF, Catálogo y Portal SINPE",
    shortLabel: "Proformas PDF",
    description: "Proformas PDF con logo, catálogo, portal interactivo y abonos.",
    routes: ["/cotizaciones", "/catalogo"],
  },
  {
    key: "store_booking",
    label: "Mini-Catálogo Web y Agenda Pública",
    shortLabel: "Tienda & Citas",
    description: "Enlaces públicos /tienda y /agendar estilo Calendly.",
    routes: [],
  },
  {
    key: "ai_agent",
    label: "Agente IA 24/7, Conocimiento y Ember IA",
    shortLabel: "Agente IA",
    description: "Bot automático 24/7, audios, fotos, piloto Kanban y guía Ember IA.",
    routes: ["/conocimiento", "/automatizaciones"],
  },
  {
    key: "campaigns",
    label: "Campañas WA, Email Marketing, Ciclo 1-7-90 y Meta Ads",
    shortLabel: "Campañas & Ads",
    description: "Campañas WA, Email Marketing, secuencias 1-7-90, Foto a Reel y Meta Ads.",
    routes: ["/campanas", "/email-marketing"],
  },
  {
    key: "team_sla",
    label: "Equipo Multi-Vendedor, Round-Robin y SLA",
    shortLabel: "Equipo & SLA",
    description: "Cuentas de vendedores, reparto por turnos y métricas SLA.",
    routes: [],
  },
  {
    key: "voip",
    label: "VoIP Oficial WhatsApp (WebRTC + Resumen IA)",
    shortLabel: "VoIP WA",
    description: "Softphone en navegador para llamadas WhatsApp y transcripción IA.",
    routes: [],
  },
  {
    key: "integrations_api",
    label: "Odoo / Webhooks, API Pública, Tarjeta y FE CR 4.4",
    shortLabel: "API & FE 4.4",
    description: "Conectores externos, API REST, links de tarjeta y Hacienda 4.4.",
    routes: [],
  },
  {
    key: "radar_audit",
    label: "Auditoría, Reporte Semanal y Radar IA",
    shortLabel: "Auditoría & Radar",
    description: "Bitácora inmutable, reporte lunes y Radar de Vanguardia IA.",
    routes: [],
  },
  {
    key: "hotel_mode",
    label: "🏨 Modo Hotel · StaySuite (Diseño & Hospitalidad)",
    shortLabel: "🏨 Modo Hotel",
    description: "Activa el diseño oscuro StaySuite CRM-AI, Habitaciones y Temporadas vs Booking/Expedia, Reservas & Vouchers, Calendario iCal y Webchat 24/7.",
    routes: ["/stay"],
    isVertical: true,
  },
  {
    key: "fe_cr_44",
    label: "🧾 Facturación Electrónica CR 4.4 (Hacienda Nativa)",
    shortLabel: "🧾 FE CR 4.4",
    description: "Facturador electrónico nativo Hacienda Costa Rica v4.4 con llave .p12 XAdES-EPES, CABYS en vivo, FE/TE/NC, XML firmado y PDF fiscal.",
    routes: ["/facturacion"],
    isVertical: true,
  },
];

export const STANDARD_MODULE_KEYS: ModuleKey[] = CRM_MODULES.filter((m) => !m.isVertical).map((m) => m.key);
export const ALL_MODULE_KEYS: ModuleKey[] = CRM_MODULES.map((m) => m.key);

export const PLAN_PRESETS: Record<
  PlanCode,
  { name: string; badge: string; summary: string; modules: ModuleKey[] }
> = {
  PRUEBA: {
    name: "Modo Prueba (14 días)",
    badge: "🧪 PRUEBA · ACCESO TOTAL",
    summary: "Todos los 10 módulos base habilitados por tiempo limitado para probar la plataforma completa.",
    modules: [...STANDARD_MODULE_KEYS],
  },
  BASICO: {
    name: "Plan BÁSICO",
    badge: "📦 BÁSICO",
    summary: "Operación comercial esencial: Bandeja, Kanban/Contactos, Proformas PDF y Tienda/Agenda.",
    modules: ["inbox", "kanban", "quotes", "store_booking"],
  },
  PRO: {
    name: "Plan PRO",
    badge: "⚡ PRO",
    summary: "Todo lo de Básico + Agente IA 24/7, Campañas/Meta Ads/Reels y Equipo Multi-Vendedor.",
    modules: ["inbox", "kanban", "quotes", "store_booking", "ai_agent", "campaigns", "team_sla"],
  },
  ENTERPRISE: {
    name: "Plan ENTERPRISE",
    badge: "👑 ENTERPRISE · TOTAL",
    summary: "Acceso total ilimitado: incluye VoIP WhatsApp, Odoo/API/FE 4.4, Auditoría y Radar IA.",
    modules: [...STANDARD_MODULE_KEYS],
  },
};

export function normalizePlan(raw?: string | null): PlanCode {
  const up = String(raw || "PRO").trim().toUpperCase();
  if (up === "PRUEBA" || up === "BASICO" || up === "PRO" || up === "ENTERPRISE") {
    return up;
  }
  return "PRO";
}

export function resolveEnabledModules(planRaw?: string | null, enabledModulesJson?: string | null): ModuleKey[] {
  const plan = normalizePlan(planRaw);
  const raw = (enabledModulesJson || "").trim();
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const validSet = new Set<string>(ALL_MODULE_KEYS);
        return parsed.filter((k): k is ModuleKey => typeof k === "string" && validSet.has(k));
      }
    } catch {
      // fall through to plan preset
    }
  }
  return [...PLAN_PRESETS[plan].modules];
}

export function requiredModuleForRoute(pathname: string): ModuleDefinition | null {
  for (const mod of CRM_MODULES) {
    if (mod.routes.some((r) => pathname === r || pathname.startsWith(r + "/"))) {
      return mod;
    }
  }
  return null;
}
