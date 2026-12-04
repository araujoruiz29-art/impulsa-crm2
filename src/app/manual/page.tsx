"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Printer,
  BookOpenCheck,
  CheckCircle2,
  Circle,
  Plug,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  ArrowRight,
  Sparkles,
  Wrench,
  Rocket,
  Layers,
} from "lucide-react";

interface StepItem {
  id: string;
  title: string;
  desc: string;
  href: string;
  cta: string;
}

interface ModuleGuide {
  id: string;
  title: string;
  summary: string;
  href: string;
  bullets: string[];
}

interface ConnectionGuide {
  id: string;
  title: string;
  subtitle: string;
  needs: string[];
  steps: string[];
  portalLabel: string;
  portalUrl: string;
  appHref: string;
  appLabel: string;
}

const STANDARD_MODULES: ModuleGuide[] = [
  {
    id: "bandeja",
    title: "💬 Conversaciones (Bandeja Omnicanal)",
    summary: "Todos tus chats de WhatsApp, Messenger, Instagram y Correo en un solo lugar.",
    href: "/bandeja",
    bullets: [
      "Responde manualmente o usa «Sugerencia IA» para redactar borradores en 1 clic.",
      "Pausa o reactiva el Agente IA en cualquier chat individual cuando un asesor toma el control.",
      "Crea una Proforma PDF o mueve la etapa del cliente sin salir de la conversación.",
    ],
  },
  {
    id: "embudo",
    title: "📊 Ventas · Kanban y Leads / Contactos",
    summary: "Visualiza tus oportunidades por etapa, organiza tu cartera y convierte Leads en 1 clic.",
    href: "/embudo",
    bullets: [
      "Arrastra tarjetas entre Nuevo Lead, Contactado, Cotizado, Seguimiento y Ganado.",
      "En Leads y Contactos (/clientes) pulsa el botón de flechas (⇄) para convertir un Lead en Cuenta + Contacto + Acuerdo en 1 clic.",
      "Los contactos marcados como Compañero o Proveedor nunca reciben respuestas automáticas de la IA.",
    ],
  },
  {
    id: "cuentas",
    title: "🏢 Cuentas y Empresas (Vista 360°)",
    summary: "Centraliza empresas B2B, B2C, Pymes y Grandes Empresas con todo su historial en un solo panel.",
    href: "/cuentas",
    bullets: [
      "Agrupa múltiples contactos, acuerdos comerciales y tickets de soporte bajo una misma empresa.",
      "Haz clic en cualquier cuenta para abrir su Vista 360° con pipeline abierto, ingresos ganados y relaciones activas.",
      "Filtra por segmento (B2B, B2C, Pyme, Gran Empresa) o tipo (Cliente, Prospecto, Socio, Proveedor) y completa campos personalizados.",
    ],
  },
  {
    id: "negocios",
    title: "💼 Acuerdos · Deals y Reglas Blueprint",
    summary: "Gestiona múltiples negocios por empresa con Kanban, pronóstico ponderado y validación Blueprint.",
    href: "/negocios",
    bullets: [
      "Crea varios acuerdos independientes para una misma cuenta con monto, moneda (CRC/USD), probabilidad y fecha estimada de cierre.",
      "Arrastra acuerdos entre etapas: si una etapa tiene regla Blueprint (ej. exigir monto > 0, fecha de cierre o motivo de pérdida), el CRM valida antes de avanzar.",
      "Consulta arriba el total de acuerdos abiertos, pipeline bruto, pronóstico ponderado y ventas ganadas.",
    ],
  },
  {
    id: "soporte",
    title: "🛟 Soporte y Tickets (Mesa de Ayuda con SLA)",
    summary: "Atiende casos postventa, garantías y reclamos con tiempos SLA automáticos y escalación.",
    href: "/soporte",
    bullets: [
      "Cada ticket calcula automáticamente su vencimiento SLA según prioridad: Urgente (4h), Alta (8h), Media (24h) y Baja (48h).",
      "Vincula cada ticket a su Cuenta y Contacto, asigna responsable y cambia el estado (Abierto, En Progreso, Esperando Cliente, Resuelto, Cerrado).",
      "Escala casos críticos con el botón de flecha superior y detecta al instante los tickets con SLA vencido.",
    ],
  },
  {
    id: "reportes",
    title: "📈 Reportes BI, Pronóstico y Anomalías",
    summary: "Analítica ejecutiva de ingresos esperados, embudo de conversión y alertas de riesgo comercial.",
    href: "/reportes",
    bullets: [
      "Visualiza el Pronóstico Ponderado (monto × probabilidad), tasa de cierre (Win Rate) y conversión de Leads a Contactos.",
      "Revisa el embudo por etapa, el rendimiento por canal/origen y el ranking de desempeño por vendedor.",
      "El Control de Anomalías detecta automáticamente acuerdos estancados (+14 días), tickets con SLA vencido y leads calientes sin contactar.",
    ],
  },
  {
    id: "cotizaciones",
    title: "📄 Cotizaciones PDF y Catálogo",
    summary: "Genera proformas profesionales con tu logo, cuentas bancarias y SINPE.",
    href: "/cotizaciones",
    bullets: [
      "Carga productos manualmente o importa en bloque desde Sitio Web, Excel (.xlsx/.csv) o PDF en Catálogo e inventario.",
      "Emite proformas PDF listas para enviar por WhatsApp o correo corporativo.",
      "Si tienes Facturación Electrónica activa, convierte cualquier proforma en Factura 4.4 en 1 clic.",
    ],
  },
  {
    id: "ia",
    title: "🤖 Agente IA y Base de Conocimiento",
    summary: "Entrena a tu asistente 24/7 con la personalidad y reglas de tu empresa.",
    href: "/conocimiento",
    bullets: [
      "En Conexiones → Agente de IA define el tono, idioma y reglas de atención de tu negocio.",
      "En Conocimiento y docs sube políticas, horarios, garantías, envíos y preguntas frecuentes.",
      "En Agente IA y reglas (/automatizaciones) prueba el bot antes de activarlo con clientes reales.",
    ],
  },
  {
    id: "campanas",
    title: "📣 Campañas WhatsApp y Ciclo 1-7-90",
    summary: "Envía plantillas aprobadas por Meta y automatiza seguimientos.",
    href: "/campanas",
    bullets: [
      "Selecciona una plantilla aprobada en WhatsApp Manager y filtra por etapa o etiqueta.",
      "Activa secuencias automáticas de seguimiento (día 1, día 7, día 90) para no perder ventas.",
      "Respeta automáticamente a los clientes que solicitaron no recibir mensajes (opt-out).",
    ],
  },
  {
    id: "email_marketing",
    title: "✉️ Email Marketing y Plantillas de Correo",
    summary: "Crea plantillas reutilizables con variables dinámicas y envía campañas segmentadas.",
    href: "/email-marketing",
    bullets: [
      "Diseña plantillas por categoría (Ventas, Seguimiento, Marketing, Soporte) usando variables como {{nombre}}, {{empresa}} y {{asesor}}.",
      "Segmenta envíos por etapa comercial y por segmento de cuenta (B2B, B2C, Pyme, Gran Empresa).",
      "Guarda borradores o envía de inmediato usando tu correo corporativo SMTP y consulta el historial de envíos.",
    ],
  },
  {
    id: "personalizacion",
    title: "🎛️ Personalización Sin Código y Blueprint",
    summary: "Adapta etapas del embudo, reglas obligatorias y campos propios sin programar.",
    href: "/personalizacion",
    bullets: [
      "Crea, edita o elimina etapas del pipeline y define la probabilidad (%) que alimenta los pronósticos de Reportes BI.",
      "Asigna reglas Blueprint a cada etapa para exigir Monto > 0, Fecha de Cierre o Motivo de Pérdida antes de mover un acuerdo.",
      "Crea campos personalizados (Texto, Número, Lista desplegable o Fecha) para Cuentas, Contactos, Acuerdos y Tickets.",
    ],
  },
  {
    id: "fe44",
    title: "🧾 Facturación Electrónica CR 4.4 (Hacienda)",
    summary: "Emite Facturas, Tiquetes y Notas de Crédito firmados directo ante Hacienda.",
    href: "/facturacion",
    bullets: [
      "Sube tu llave criptográfica (.p12) + PIN y tus credenciales ATV en la pestaña Configuración.",
      "Busca códigos CABYS oficiales en línea al agregar líneas de producto o servicio.",
      "Descarga XML firmado, respuesta de Hacienda y PDF desde el historial.",
    ],
  },
];

const HOTEL_MODULES: ModuleGuide[] = [
  {
    id: "habitaciones",
    title: "🛏️ Habitaciones, Temporadas y Moneda (USD/CRC)",
    summary: "Configura tus categorías, inventario, tipo de cambio y simulador vs OTAs.",
    href: "/stay/habitaciones",
    bullets: [
      "Crea tus tipos de habitación con tarifa base, unidades disponibles, amenidades y foto.",
      "Agrega temporadas (Alta, Verde, Feriados) con multiplicador automático de tarifa.",
      "Elige moneda principal (USD o CRC) y tipo de cambio para mostrar equivalencias al instante.",
    ],
  },
  {
    id: "reservas",
    title: "📅 Reservas Directas, Vouchers y Calendario iCal",
    summary: "Controla reservas sin comisión OTA, envía vouchers y sincroniza con Booking/Airbnb.",
    href: "/stay/reservas",
    bullets: [
      "Confirma reservas, marca pagos y envía el voucher por correo o WhatsApp en 1 clic.",
      "Revisa ocupación a 14 días en Calendario & iCal (/stay/calendario).",
      "Copia tu enlace .ics en Booking.com o Airbnb para evitar reservas duplicadas.",
    ],
  },
];

const CONNECTIONS: ConnectionGuide[] = [
  {
    id: "whatsapp",
    title: "1. WhatsApp Business (Meta Cloud API)",
    subtitle: "Recibe y responde mensajes reales de WhatsApp desde la Bandeja.",
    needs: [
      "Cuenta en Meta Business / Developers",
      "Token Permanente (System User Token)",
      "Phone Number ID y WABA ID",
    ],
    steps: [
      "Entra a Meta Developers → Tu App → WhatsApp → Configuración de la API.",
      "Copia el Phone Number ID, WABA ID y genera un Token Permanente (System User).",
      "En el CRM ve a Conexiones y empresa → Meta Cloud API & WhatsApp, pega los datos y guarda.",
      "Copia la URL del Webhook y tu Verify Token del CRM y pégalos en Meta → Webhook (suscribe el campo «messages»).",
    ],
    portalLabel: "Abrir Meta Developers",
    portalUrl: "https://developers.facebook.com/apps/",
    appHref: "/configuracion",
    appLabel: "Ir a Conexiones Meta",
  },
  {
    id: "social",
    title: "2. Facebook Messenger e Instagram Direct",
    subtitle: "Centraliza mensajes de tu Página de Facebook e Instagram Profesional.",
    needs: [
      "Página de Facebook vinculada a tu Instagram Profesional",
      "Facebook Page ID",
      "Token Permanente con permisos pages_messaging e instagram_manage_messages",
    ],
    steps: [
      "En tu Página de Facebook → Configuración → Información de la página copia el Page ID.",
      "Pega el Page ID en Conexiones y empresa → sección Facebook Messenger e Instagram Direct.",
      "Guarda y pulsa «Verificar Messenger e Instagram» para detectar tu cuenta de Instagram automáticamente.",
    ],
    portalLabel: "Abrir Meta Business Suite",
    portalUrl: "https://business.facebook.com/",
    appHref: "/configuracion",
    appLabel: "Ir a Conexiones Meta",
  },
  {
    id: "email",
    title: "3. Correo Corporativo (SMTP + IMAP)",
    subtitle: "Envía proformas y recibe correos de clientes directo en el CRM.",
    needs: [
      "Servidor SMTP y puerto (ej. 465 SSL)",
      "Servidor IMAP y puerto (ej. 993 SSL)",
      "Correo y contraseña (o contraseña de aplicación si usas Gmail/Workspace)",
    ],
    steps: [
      "Ve a Conexiones y empresa → pestaña Correo SMTP / IMAP.",
      "Haz clic en «Agregar otro correo» y completa los datos SMTP e IMAP de tu proveedor.",
      "Guarda y pulsa «Probar» para confirmar envío y recepción.",
    ],
    portalLabel: "Contraseñas de aplicación Google",
    portalUrl: "https://myaccount.google.com/apppasswords",
    appHref: "/configuracion",
    appLabel: "Ir a Correo SMTP/IMAP",
  },
  {
    id: "ai",
    title: "4. Agente de IA (Google Gemini)",
    subtitle: "Activa respuestas inteligentes 24/7 con la personalidad de tu empresa.",
    needs: [
      "API Key gratuita o de pago de Google AI Studio (empieza con AIza...)",
      "Instrucciones y base de conocimiento de tu negocio",
    ],
    steps: [
      "Crea tu API Key en Google AI Studio y cópiala.",
      "En el CRM ve a Conexiones y empresa → pestaña Agente de IA, pega la API Key y guarda.",
      "Redacta las Instrucciones / Personalidad y Base de Conocimiento de tu empresa.",
      "Pulsa «Probar Conexión IA (Gemini)» para verificar que responde correctamente.",
    ],
    portalLabel: "Obtener API Key en Google AI Studio",
    portalUrl: "https://aistudio.google.com/apikey",
    appHref: "/configuracion",
    appLabel: "Ir a Agente de IA",
  },
  {
    id: "fe44",
    title: "5. Facturación Electrónica CR 4.4 (Hacienda)",
    subtitle: "Firma y envía comprobantes electrónicos oficiales a Hacienda Costa Rica.",
    needs: [
      "Llave criptográfica (.p12) y PIN de ATV",
      "Usuario y contraseña de API Hacienda (Sandbox o Producción)",
      "Datos fiscales del emisor (cédula, actividad económica, ubicación)",
    ],
    steps: [
      "Ingresa a Facturación CR 4.4 (/facturacion) → pestaña Configuración.",
      "Completa los datos del emisor y elige Pruebas (Sandbox) o Producción.",
      "Sube tu archivo .p12 con su PIN y guarda tus credenciales ATV.",
      "Pulsa «Probar Conexión ATV» y emite tu primer comprobante de prueba.",
    ],
    portalLabel: "Abrir Portal ATV Hacienda",
    portalUrl: "https://atv.hacienda.go.cr/",
    appHref: "/facturacion",
    appLabel: "Ir a Facturación CR 4.4",
  },
];

const TROUBLESHOOTING = [
  {
    q: "No llegan mensajes de WhatsApp al CRM",
    a: "Verifica en Meta Developers que el Webhook esté verificado con tu Verify Token y suscrito al campo «messages».",
  },
  {
    q: "El Agente IA no responde en un chat",
    a: "Revisa que la IA no esté pausada en ese chat, que el Modo Manual Total esté apagado y que tu API Key de Gemini sea válida.",
  },
  {
    q: "El correo corporativo da error de autenticación",
    a: "Si usas Gmail o Google Workspace, genera una «Contraseña de aplicación» de 16 caracteres en lugar de tu clave normal.",
  },
  {
    q: "Hacienda rechaza una factura",
    a: "Confirma que el código CABYS sea de 13 dígitos, que el .p12 corresponda al ambiente (Sandbox vs Producción) y revisa el detalle en el historial.",
  },
  {
    q: "No puedo mover un Acuerdo a otra etapa en el Kanban (/negocios)",
    a: "Esa etapa tiene una regla Blueprint obligatoria (por ejemplo, exige monto mayor a 0, fecha estimada de cierre o motivo de pérdida). Completa el campo o ajusta las reglas en Personalización y Blueprint (/personalizacion).",
  },
  {
    q: "Una campaña de Email Marketing muestra 0 enviados",
    a: "Verifica que tengas una cuenta SMTP configurada en Conexiones y empresa (/configuracion) y que tus clientes en esa etapa/segmento tengan correo registrado y no estén marcados como opt-out.",
  },
];

export default function ManualPage() {
  const [tab, setTab] = useState<"inicio" | "modulos" | "conexiones">("inicio");
  const [isHotelMode, setIsHotelMode] = useState(false);
  const [hasFe44, setHasFe44] = useState(false);
  const [brandName, setBrandName] = useState("tu empresa");
  const [workspaceId, setWorkspaceId] = useState("default");
  const [doneSteps, setDoneSteps] = useState<string[]>([]);
  const [openModuleId, setOpenModuleId] = useState<string>("bandeja");
  const [openConnId, setOpenConnId] = useState<string>("whatsapp");
  const [showTrouble, setShowTrouble] = useState(false);

  useEffect(() => {
    fetch("/api/workspaces")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.workspaces) return;
        const activeId = d.activeWorkspaceId || "default";
        setWorkspaceId(activeId);
        const ws = d.workspaces.find((w: { id: string }) => w.id === activeId) || d.workspaces[0];
        if (ws) {
          setBrandName(ws.brandName || "tu empresa");
          const mods: string[] = Array.isArray(ws.enabledModules) ? ws.enabledModules : [];
          setIsHotelMode(mods.includes("hotel_mode"));
          setHasFe44(mods.includes("fe_cr_44"));
        }
        try {
          const saved = JSON.parse(localStorage.getItem(`manual_steps_${activeId}`) || "[]");
          if (Array.isArray(saved)) setDoneSteps(saved);
        } catch {
          // ignore
        }
      })
      .catch(() => {});
  }, []);

  const toggleStep = (id: string) => {
    setDoneSteps((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(`manual_steps_${workspaceId}`, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const quickSteps: StepItem[] = [
    {
      id: "empresa",
      title: "1. Completa los datos de tu empresa",
      desc: "Sube tu logotipo, teléfono, cuentas bancarias/SINPE y datos de proforma.",
      href: "/configuracion",
      cta: "Ir a Empresa",
    },
    isHotelMode
      ? {
          id: "catalogo",
          title: "2. Carga tus habitaciones, tarifas y temporadas",
          desc: "Define categorías, moneda (USD/CRC), tipo de cambio y beneficios por reserva directa.",
          href: "/stay/habitaciones",
          cta: "Ir a Habitaciones",
        }
      : {
          id: "catalogo",
          title: "2. Carga tu catálogo de productos o servicios",
          desc: "Agrega precios e IVA para cotizar rápido y que la IA responda con datos reales.",
          href: "/catalogo",
          cta: "Ir a Catálogo",
        },
    {
      id: "ia",
      title: "3. Conecta tu Agente IA y Base de Conocimiento",
      desc: "Pega tu API Key de Gemini, define la personalidad del bot y sube tus políticas.",
      href: "/conocimiento",
      cta: "Ir a Conocimiento",
    },
    {
      id: "canales",
      title: "4. Conecta WhatsApp, Redes y Correo",
      desc: "Vincula Meta Cloud API y tu correo SMTP/IMAP para recibir todo en la Bandeja.",
      href: "/configuracion",
      cta: "Ir a Conexiones",
    },
    hasFe44
      ? {
          id: "operar",
          title: "5. Configura Facturación CR 4.4 y empieza a operar",
          desc: "Sube tu .p12 + ATV si emites facturas electrónicas y atiende clientes desde la Bandeja.",
          href: "/facturacion",
          cta: "Ir a Facturación",
        }
      : {
          id: "operar",
          title: "5. Empieza a atender clientes desde la Bandeja",
          desc: "Responde chats, mueve etapas en Ventas Kanban y envía cotizaciones PDF.",
          href: "/bandeja",
          cta: "Abrir Bandeja",
        },
    {
      id: "personalizacion",
      title: "6. Personaliza tu Pipeline, Blueprint y Campos Propios",
      desc: "Adapta etapas, probabilidades de pronóstico, reglas Blueprint y campos personalizados para Cuentas, Acuerdos y Tickets.",
      href: "/personalizacion",
      cta: "Ir a Personalización",
    },
  ];

  const modulesList = [
    ...(isHotelMode ? HOTEL_MODULES : []),
    ...STANDARD_MODULES.filter((m) => m.id !== "fe44" || hasFe44),
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-12">
      {/* Header */}
      <div className="no-print bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-50 text-[#22115d] shrink-0">
              <BookOpenCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">
                Centro de Ayuda y Conexiones · {brandName}
              </h1>
              <p className="text-xs text-slate-500">
                Guía práctica paso a paso para poner en marcha tu plataforma sin complicaciones.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white rounded-xl shrink-0"
          >
            <Printer className="w-4 h-4" /> Imprimir / PDF
          </button>
        </div>

        {/* 3 Clean Tabs */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setTab("inicio")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
              tab === "inicio"
                ? "bg-[#22115d] text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <Rocket className="w-4 h-4" /> 1. Inicio Rápido (5 pasos)
          </button>
          <button
            type="button"
            onClick={() => setTab("modulos")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
              tab === "modulos"
                ? "bg-[#22115d] text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <Layers className="w-4 h-4" /> 2. Guía por Módulo
          </button>
          <button
            type="button"
            onClick={() => setTab("conexiones")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
              tab === "conexiones"
                ? "bg-[#0070C0] text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <Plug className="w-4 h-4" /> 3. Conectar WhatsApp, Correo, IA y Hacienda
          </button>
        </div>
      </div>

      {/* TAB 1: INICIO RAPIDO */}
      {tab === "inicio" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 px-1">
            <span>Marca cada paso conforme lo completes:</span>
            <span className="font-bold text-indigo-700">
              {doneSteps.length} / {quickSteps.length} completados
            </span>
          </div>
          {quickSteps.map((st) => {
            const done = doneSteps.includes(st.id);
            return (
              <div
                key={st.id}
                className={`bg-white rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                  done ? "border-emerald-300 bg-emerald-50/40" : "border-slate-200"
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => toggleStep(st.id)}
                    className="mt-0.5 text-emerald-600 shrink-0"
                    title="Marcar como completado"
                  >
                    {done ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-300 hover:text-indigo-500" />
                    )}
                  </button>
                  <div>
                    <div className={`font-extrabold text-sm ${done ? "line-through text-slate-500" : "text-slate-900"}`}>
                      {st.title}
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">{st.desc}</p>
                  </div>
                </div>
                <Link
                  href={st.href}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-[#22115d] text-xs font-extrabold shrink-0 self-start sm:self-center"
                >
                  {st.cta} <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: GUIA POR MODULO (ACORDEON) */}
      {tab === "modulos" && (
        <div className="space-y-2.5">
          {modulesList.map((m) => {
            const isOpen = openModuleId === m.id;
            return (
              <div key={m.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenModuleId(isOpen ? "" : m.id)}
                  className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition"
                >
                  <div>
                    <div className="font-extrabold text-sm text-slate-900">{m.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{m.summary}</div>
                  </div>
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 pt-1 border-t border-slate-100 space-y-3 text-xs text-slate-700">
                    <ul className="space-y-1.5 list-disc pl-5">
                      {m.bullets.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                    <Link
                      href={m.href}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#22115d] text-white font-bold hover:opacity-95"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Abrir módulo <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: CONEXIONES (ACORDEON) */}
      {tab === "conexiones" && (
        <div className="space-y-3">
          {CONNECTIONS.map((c) => {
            const isOpen = openConnId === c.id;
            return (
              <div key={c.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenConnId(isOpen ? "" : c.id)}
                  className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition"
                >
                  <div>
                    <div className="font-extrabold text-sm text-slate-900">{c.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{c.subtitle}</div>
                  </div>
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                      <div className="font-bold text-slate-800 mb-1">Qué necesitas tener a mano:</div>
                      <ul className="list-disc pl-5 space-y-0.5 text-slate-600">
                        {c.needs.map((n) => (
                          <li key={n}>{n}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="font-bold text-slate-800 mb-1.5">Pasos para conectar:</div>
                      <ol className="list-decimal pl-5 space-y-1 text-slate-700">
                        {c.steps.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ol>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <a
                        href={c.portalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> {c.portalLabel}
                      </a>
                      <Link
                        href={c.appHref}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0070C0] hover:bg-[#005a9e] text-white font-bold"
                      >
                        {c.appLabel} <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Troubleshooting */}
          <div className="bg-white rounded-2xl border border-amber-200 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowTrouble(!showTrouble)}
              className="w-full p-4 flex items-center justify-between gap-3 text-left bg-amber-50/60 hover:bg-amber-50 transition"
            >
              <div className="flex items-center gap-2 font-extrabold text-sm text-amber-950">
                <Wrench className="w-4 h-4 text-amber-700" /> Solución rápida de problemas frecuentes
              </div>
              {showTrouble ? (
                <ChevronDown className="w-4 h-4 text-amber-700 shrink-0" />
              ) : (
                <ChevronRight className="w-4 h-4 text-amber-700 shrink-0" />
              )}
            </button>
            {showTrouble && (
              <div className="p-4 space-y-2.5 text-xs border-t border-amber-100">
                {TROUBLESHOOTING.map((t) => (
                  <div key={t.q} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                    <div className="font-bold text-slate-900">{t.q}</div>
                    <div className="text-slate-600 mt-0.5">{t.a}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
