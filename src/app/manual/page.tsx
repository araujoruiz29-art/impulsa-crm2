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
  portalLabel?: string;
  portalUrl?: string;
  appHref: string;
  appLabel: string;
}

const STANDARD_MODULES: ModuleGuide[] = [
  {
    id: "navegacion",
    title: "🧭 Navegación v2.0, Menú Superior y Seguridad",
    summary: "Panel izquierdo organizado en 4 bloques y menú superior derecho con empresas, plan, estado y cierre de sesión.",
    href: "/",
    bullets: [
      "El menú lateral se divide en 4 bloques: Principal (operación diaria), Ventas y CRM, Marketing y Análisis, e IA y Sistema.",
      "Haz clic en el nombre de tu empresa arriba a la derecha para cambiar entre empresas asignadas, ver tu plan activo, el estado de tus conexiones (Nube PG, WA, Mail, IA) y cerrar sesión.",
      "Por seguridad v2.0, el registro público está deshabilitado y solo el SuperAdmin de la plataforma puede habilitar nuevas empresas desde /admin.",
    ],
  },
  {
    id: "bandeja",
    title: "💬 Conversaciones (Bandeja Omnicanal)",
    summary: "Atiende WhatsApp, Facebook Messenger, Instagram Direct y Correo desde una sola pantalla.",
    href: "/bandeja",
    bullets: [
      "Responde manualmente o usa «Sugerencia IA» para generar borradores inteligentes en 1 clic.",
      "Pausa o reactiva el Agente IA en cualquier chat individual cuando un asesor toma el control.",
      "Crea una Proforma PDF, registra notas internas o mueve la etapa del cliente sin salir del chat.",
    ],
  },
  {
    id: "avisos",
    title: "🔔 Avisos al Vendedor y Agenda de Tareas",
    summary: "Recibe alertas en tiempo real cuando un cliente pide cotización o requiere atención humana.",
    href: "/avisos",
    bullets: [
      "Cuando la IA detecta intención de compra o una consulta compleja, crea un aviso inmediato para el vendedor.",
      "En Agenda y tareas (/agenda) organiza llamadas, seguimientos y citas pendientes por fecha.",
    ],
  },
  {
    id: "embudo",
    title: "📊 Ventas · Kanban y Leads / Contactos",
    summary: "Visualiza tus oportunidades por etapa, organiza tu cartera y convierte Leads en 1 clic.",
    href: "/embudo",
    bullets: [
      "Arrastra tarjetas entre etapas en Ventas · Kanban para llevar control visual del cierre.",
      "En Leads y Contactos (/clientes) pulsa el ícono de flechas (⇄) para convertir un Lead en Cuenta + Contacto + Acuerdo en 1 clic.",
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
    title: "📄 Cotizaciones PDF y Catálogo e Inventario",
    summary: "Genera proformas profesionales con tu logo, cuentas bancarias, SINPE y numeración personalizada.",
    href: "/cotizaciones",
    bullets: [
      "Carga productos manualmente o importa en bloque desde Sitio Web (URL), Excel (.xlsx/.csv) o PDF en Catálogo e inventario (/catalogo).",
      "Emite proformas PDF con tu marca listas para enviar por WhatsApp o correo corporativo y registra abonos/pagos.",
      "Configura el consecutivo inicial de proformas (desde 1 o el número que prefieras) en Conexiones y empresa.",
    ],
  },
  {
    id: "ia",
    title: "🤖 Agente IA 24/7 y Base de Conocimiento",
    summary: "Entrena a tu asistente con las políticas, catálogo y reglas de atención de tu empresa.",
    href: "/conocimiento",
    bullets: [
      "En Conexiones y empresa → Agente de IA alterna en 1 clic entre Modo Automático 24/7 y Respuesta Manual Total.",
      "En Conocimiento y docs (/conocimiento) sube políticas, horarios, garantías, envíos y preguntas frecuentes.",
      "En Agente IA y reglas (/automatizaciones) prueba el bot en el simulador antes de activarlo con clientes reales.",
    ],
  },
  {
    id: "campanas",
    title: "📣 Campañas WhatsApp y Ciclo 1-7-90",
    summary: "Envía plantillas aprobadas por Meta y automatiza seguimientos comerciales.",
    href: "/campanas",
    bullets: [
      "Selecciona una plantilla aprobada en WhatsApp Manager y filtra por etapa o etiqueta.",
      "Activa secuencias automáticas de seguimiento (día 1, día 7, día 90) para recuperar oportunidades.",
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
    id: "configuracion",
    title: "⚙️ Equipo, Tienda Pública, Agenda y Respaldos",
    summary: "Administra vendedores, enlaces públicos para clientes y respaldos en la nube.",
    href: "/configuracion",
    bullets: [
      "En Equipo y Vendedores crea accesos para tu equipo comercial y reparte conversaciones.",
      "En Vanguardia obtén tus enlaces públicos de Mini-Catálogo (/tienda) y Agenda de citas (/agendar).",
      "En Respaldos y Nube descarga copias JSON de tu información o configura respaldos periódicos.",
    ],
  },
  {
    id: "fe44",
    title: "🧾 Facturación Electrónica CR 4.4 (Hacienda)",
    summary: "Emite Facturas, Tiquetes y Notas de Crédito firmados directo ante Hacienda Costa Rica.",
    href: "/facturacion",
    bullets: [
      "Sube tu llave criptográfica (.p12) + PIN y tus credenciales ATV en la pestaña Configuración.",
      "Busca códigos CABYS oficiales en línea al agregar líneas de producto o servicio.",
      "Convierte proformas aprobadas en Factura 4.4 y descarga XML firmado, respuesta de Hacienda y PDF.",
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
    id: "meta",
    title: "1. WhatsApp Business, Messenger e Instagram (Conexión en 1 Clic)",
    subtitle: "Vincula todos tus canales de Meta automáticamente sin copiar tokens ni webhooks a mano.",
    needs: [
      "Tu cuenta de Facebook administradora de la Página y de WhatsApp Business",
      "Cuenta de Instagram Profesional vinculada a tu Página de Facebook (opcional)",
    ],
    steps: [
      "Ve a Conexiones y empresa (/configuracion) → pestaña «Meta Cloud API & WhatsApp».",
      "Haz clic en el botón azul «Conectar con Meta (1 clic)» e inicia sesión con tu cuenta de Facebook.",
      "Selecciona tu Página, cuenta de Instagram y número de WhatsApp Business: el CRM configura automáticamente tokens permanentes y webhooks.",
      "Pulsa «Verificar WhatsApp» o «Enviar WhatsApp Prueba» para confirmar que todo quedó activo (la sección manual avanzada solo es necesaria para casos especiales).",
    ],
    portalLabel: "Abrir Meta Business Suite",
    portalUrl: "https://business.facebook.com/",
    appHref: "/configuracion?tab=meta",
    appLabel: "Conectar Meta (1 clic)",
  },
  {
    id: "email",
    title: "2. Correo Corporativo Multi-Cuenta (SMTP + IMAP)",
    subtitle: "Envía proformas PDF, campañas de Email Marketing y recibe correos en la Bandeja.",
    needs: [
      "Dirección de correo y contraseña (si usas Gmail o Google Workspace, usa una «Contraseña de aplicación» de 16 caracteres)",
      "Servidor SMTP (ej. puerto 465 SSL) e IMAP (ej. puerto 993 SSL) de tu proveedor",
    ],
    steps: [
      "Ve a Conexiones y empresa (/configuracion) → pestaña «Correo SMTP / IMAP».",
      "Agrega una o varias cuentas de correo corporativo y marca cuál será la cuenta predeterminada.",
      "Guarda los cambios y pulsa «Probar SMTP» y «Probar IMAP» para confirmar envío y recepción.",
    ],
    portalLabel: "Contraseñas de aplicación Google",
    portalUrl: "https://myaccount.google.com/apppasswords",
    appHref: "/configuracion?tab=email",
    appLabel: "Ir a Correo SMTP/IMAP",
  },
  {
    id: "ai",
    title: "3. Agente de IA (Google Gemini) y Modo Manual / 24-7",
    subtitle: "Activa respuestas inteligentes en textos, audios y fotos con la personalidad de tu marca.",
    needs: [
      "API Key de Google AI Studio (empieza con AIza...)",
      "Instrucciones de atención y políticas en Conocimiento y docs",
    ],
    steps: [
      "Crea tu API Key en Google AI Studio y cópiala.",
      "Ve a Conexiones y empresa (/configuracion) → pestaña «Agente de IA», pega la llave y guarda.",
      "Elige arriba si deseas «IA Automática 24/7» o «Respuesta 100% Manual» (donde la IA solo te da borradores sugeridos).",
      "Pulsa «Probar Conexión IA (Gemini)» para confirmar que responde correctamente.",
    ],
    portalLabel: "Obtener API Key en Google AI Studio",
    portalUrl: "https://aistudio.google.com/apikey",
    appHref: "/configuracion?tab=ai",
    appLabel: "Ir a Agente de IA",
  },
  {
    id: "team_public",
    title: "4. Equipo de Ventas, Tienda Pública y Respaldos",
    subtitle: "Configura accesos para tus asesores, enlaces públicos para clientes y copias de seguridad.",
    needs: [
      "Correos de tus asesores para crearles usuario en Equipo y Vendedores",
      "Productos cargados en Catálogo si deseas compartir tu Mini-Catálogo Web",
    ],
    steps: [
      "En Conexiones y empresa → «Equipo y Vendedores» agrega tus asesores para asignarles leads, acuerdos y tickets.",
      "En «Vanguardia · Tienda · API · Auditoría» copia tus enlaces públicos de Mini-Catálogo Web y Agenda de Citas.",
      "En «Respaldos y Nube» descarga un respaldo JSON cuando lo necesites.",
    ],
    appHref: "/configuracion",
    appLabel: "Ir a Configuración",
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
    id: "meta",
    q: "No llegan mensajes de WhatsApp, Messenger o Instagram al CRM",
    a: "Entra a Conexiones y empresa → Meta Cloud API & WhatsApp y pulsa «Reconectar / Actualizar Meta (1 clic)» para renovar permisos y webhooks automáticamente, luego usa «Verificar WhatsApp».",
  },
  {
    id: "ia",
    q: "El Agente IA no responde automáticamente en un chat",
    a: "Revisa que no esté activo el «Modo Manual Total» en Conexiones → Agente de IA, que la IA no esté pausada en ese chat individual y que el contacto no esté marcado como Compañero/Proveedor.",
  },
  {
    id: "blueprint",
    q: "No puedo mover un Acuerdo a otra etapa en el Kanban (/negocios)",
    a: "Esa etapa tiene una regla Blueprint obligatoria (por ejemplo, exige monto mayor a 0, fecha estimada de cierre o motivo de pérdida). Completa ese dato en el acuerdo o ajusta las reglas en Personalización y Blueprint (/personalizacion).",
  },
  {
    id: "email_camp",
    q: "Una campaña de Email Marketing muestra 0 enviados o error SMTP",
    a: "Verifica tu cuenta en Conexiones → Correo SMTP / IMAP (si usas Gmail/Workspace requiere una «Contraseña de aplicación» de 16 caracteres) y confirma que los clientes de ese segmento tengan correo registrado y no estén en opt-out.",
  },
  {
    id: "fe44",
    q: "Hacienda rechaza una factura electrónica",
    a: "Confirma que el código CABYS sea de 13 dígitos, que el .p12 corresponda al ambiente (Sandbox vs Producción) y revisa el detalle devuelto por Hacienda en el historial.",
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
  const [openConnId, setOpenConnId] = useState<string>("meta");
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
      desc: "Sube tu logotipo, teléfono, cuentas bancarias/SINPE y consecutivo de proformas PDF.",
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
          title: "2. Carga o importa tu catálogo de productos",
          desc: "Agrega productos manualmente o impórtalos desde Sitio Web, Excel (.xlsx/.csv) o PDF.",
          href: "/catalogo",
          cta: "Ir a Catálogo",
        },
    {
      id: "canales",
      title: "3. Conecta WhatsApp, Redes (1 clic) y Correo",
      desc: "Pulsa «Conectar con Meta (1 clic)» para WhatsApp/Messenger/IG y agrega tu correo SMTP/IMAP.",
      href: "/configuracion?tab=meta",
      cta: "Conectar Canales",
    },
    {
      id: "ia",
      title: "4. Activa tu Agente IA y Base de Conocimiento",
      desc: "Pega tu API Key de Gemini, elige Modo 24/7 o Manual y sube tus políticas y preguntas frecuentes.",
      href: "/conocimiento",
      cta: "Ir a Conocimiento",
    },
    {
      id: "personalizacion",
      title: "5. Personaliza tu Pipeline, Blueprint y Campos Propios",
      desc: "Ajusta etapas, probabilidades de pronóstico BI, reglas Blueprint y campos personalizados sin código.",
      href: "/personalizacion",
      cta: "Ir a Personalización",
    },
    hasFe44
      ? {
          id: "operar",
          title: "6. Configura Facturación CR 4.4 y empieza a operar",
          desc: "Sube tu .p12 + ATV si emites facturas electrónicas y gestiona clientes, acuerdos y tickets.",
          href: "/facturacion",
          cta: "Ir a Facturación",
        }
      : {
          id: "operar",
          title: "6. Empieza a operar tu CRM completo",
          desc: "Atiende en Bandeja, convierte Leads en Cuentas + Acuerdos, gestiona Soporte SLA y revisa Reportes BI.",
          href: "/bandeja",
          cta: "Abrir Bandeja",
        },
  ];

  const modulesList = [
    ...(isHotelMode ? HOTEL_MODULES : []),
    ...STANDARD_MODULES.filter((m) => m.id !== "fe44" || hasFe44),
  ];

  const connectionsList = CONNECTIONS.filter((c) => c.id !== "fe44" || hasFe44);
  const troubleList = TROUBLESHOOTING.filter((t) => t.id !== "fe44" || hasFe44);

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
                Manual de Uso y Conexiones · {brandName}
              </h1>
              <p className="text-xs text-slate-500">
                Guía actualizada de todos los módulos del CRM, conexión Meta en 1 clic, BI, Blueprint, Soporte SLA y Email Marketing.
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
            <Rocket className="w-4 h-4" /> 1. Inicio Rápido ({quickSteps.length} pasos)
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
            <Layers className="w-4 h-4" /> 2. Guía por Módulo ({modulesList.length})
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
            <Plug className="w-4 h-4" /> 3. Conexiones Actuales ({connectionsList.length})
          </button>
        </div>
      </div>

      {/* TAB 1: INICIO RAPIDO */}
      {tab === "inicio" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 px-1">
            <span>Marca cada paso conforme lo completes:</span>
            <span className="font-bold text-indigo-700">
              {doneSteps.filter((id) => quickSteps.some((s) => s.id === id)).length} / {quickSteps.length} completados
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
          {connectionsList.map((c) => {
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
                      {c.portalUrl && c.portalLabel && (
                        <a
                          href={c.portalUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> {c.portalLabel}
                        </a>
                      )}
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
                {troubleList.map((t) => (
                  <div key={t.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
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
