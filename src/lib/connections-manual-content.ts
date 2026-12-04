export interface ConnectionLink {
  label: string;
  url: string;
  note: string;
}

export interface ConnectionStep {
  title: string;
  details: string[];
  link?: { label: string; url: string };
}

export interface ConnectionGuideSection {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  badge: string;
  prerequisites: string[];
  steps: ConnectionStep[];
  crmFields: Array<{ field: string; whereToFind: string }>;
  warning?: string;
}

export const QUICK_PORTAL_LINKS: ConnectionLink[] = [
  {
    label: "impulsa CRM · Configuración y Conexiones",
    url: "https://impulsa-crm2.vercel.app/configuracion",
    note: "Pantalla donde conectas Meta en 1 clic (WhatsApp, Messenger, Instagram), correos SMTP/IMAP y Gemini IA.",
  },
  {
    label: "Meta Business Suite",
    url: "https://business.facebook.com/",
    note: "Administra tu Página de Facebook, cuenta de Instagram Profesional, WhatsApp Business y Cuentas Publicitarias.",
  },
  {
    label: "Meta Business · WhatsApp Manager",
    url: "https://business.facebook.com/wa/manage/home/",
    note: "Administra números registrados, perfil, plantillas aprobadas y método de pago.",
  },
  {
    label: "Google AI Studio (Llave API de Gemini IA)",
    url: "https://aistudio.google.com/apikey",
    note: "Crea tu API Key de Gemini para activar el Agente IA, transcripción de audios y visión.",
  },
  {
    label: "Google · Contraseñas de Aplicación (Gmail / Workspace)",
    url: "https://myaccount.google.com/apppasswords",
    note: "Genera contraseña especial de 16 letras si conectas un correo de Gmail por SMTP/IMAP.",
  },
  {
    label: "Portal ATV · Ministerio de Hacienda CR",
    url: "https://atv.hacienda.go.cr/",
    note: "Descarga tu llave criptográfica (.p12) y gestiona credenciales API para Facturación Electrónica 4.4.",
  },
];

export const CONNECTION_GUIDES: ConnectionGuideSection[] = [
  {
    id: "meta-1click",
    number: "01",
    title: "WhatsApp Business, Facebook Messenger e Instagram (Conexión en 1 Clic)",
    subtitle: "Vincula todos tus canales de Meta automáticamente sin copiar tokens ni webhooks a mano.",
    badge: "META OAUTH 1 CLIC",
    prerequisites: [
      "Tu cuenta de Facebook administradora de la Página y de WhatsApp Business.",
      "Cuenta de Instagram Profesional (Empresa o Creador) vinculada a tu Página de Facebook (opcional).",
      "Una tarjeta agregada en Facturación de Meta Business para habilitar envíos en producción (responder dentro de 24h es gratis).",
    ],
    steps: [
      {
        title: "Abrir la pestaña Meta en Conexiones y empresa",
        link: { label: "Abrir Conexión Meta (1 clic)", url: "https://impulsa-crm2.vercel.app/configuracion?tab=meta" },
        details: [
          "Entra a Conexiones y empresa (/configuracion) → pestaña «Meta Cloud API & WhatsApp».",
          "Pulsa el botón azul «Conectar con Meta (1 clic)» e inicia sesión con tu cuenta de Facebook.",
        ],
      },
      {
        title: "Seleccionar tus activos y confirmar",
        details: [
          "Selecciona tu Página de Facebook, cuenta de Instagram Profesional y número de WhatsApp Business.",
          "El CRM configura automáticamente tokens permanentes, IDs de página/cuenta y suscripción de webhooks.",
        ],
      },
      {
        title: "Verificar la conexión en vivo",
        details: [
          "Pulsa «Verificar WhatsApp» y «Verificar Messenger e Instagram» para confirmar que todo quedó activo.",
          "La sección «Configuración Avanzada / Manual» solo es necesaria si deseas editar algún ID o Meta Ad Account ID manualmente.",
        ],
      },
    ],
    crmFields: [
      { field: "Conexión 1 clic", whereToFind: "Conexiones y empresa → Meta Cloud API & WhatsApp → Conectar con Meta (1 clic)" },
      { field: "Meta Ad Account ID (Opcional)", whereToFind: "Meta Business → Cuentas publicitarias (formato act_123456789)" },
    ],
    warning:
      "En números reales de producción, Meta bloquea la plantilla demo «hello_world» (error #131058). Para probar un número real, envía primero un WhatsApp desde otro teléfono hacia tu número comercial para abrir la ventana gratuita de 24 horas.",
  },
  {
    id: "correos",
    number: "02",
    title: "Correos Corporativos (SMTP para enviar + IMAP para recibir)",
    subtitle: "Conecta uno o varios buzones (cPanel, Hosting propio, Gmail / Google Workspace o Outlook / Microsoft 365).",
    badge: "SMTP + IMAP MULTICUENTA",
    prerequisites: [
      "Dirección de correo completa y su contraseña (en Gmail o Microsoft 365 requiere Contraseña de Aplicación de 16 caracteres).",
      "Confirmar que tu proveedor tenga habilitado acceso IMAP y SMTP.",
    ],
    steps: [
      {
        title: "Agregar cuenta de correo corporativo",
        link: { label: "Abrir Pestaña de Correos", url: "https://impulsa-crm2.vercel.app/configuracion?tab=email" },
        details: [
          "Entra a Conexiones y empresa → pestaña «Correo SMTP / IMAP».",
          "Puedes agregar varias cuentas (ej. ventas@ y soporte@) y marcar una como «Predeterminada».",
          "Para dominio propio: SMTP mail.tudominio.com (465 SSL) · IMAP mail.tudominio.com (993 SSL).",
          "Para Gmail/Workspace: SMTP smtp.gmail.com (465 SSL) · IMAP imap.gmail.com (993 SSL) usando Contraseña de Aplicación.",
        ],
      },
      {
        title: "Probar envío, recepción y sincronizar",
        details: [
          "Haz clic en «Guardar cuenta», luego en «Probar SMTP» y «Probar IMAP» (ambos en verde ✅) y por último «Sincronizar bandeja».",
        ],
      },
    ],
    crmFields: [
      { field: "SMTP Host / Puerto", whereToFind: "mail.tudominio.com (465 SSL) · smtp.gmail.com (465) · smtp.office365.com (587)" },
      { field: "IMAP Host / Puerto", whereToFind: "mail.tudominio.com (993 SSL) · imap.gmail.com (993) · outlook.office365.com (993)" },
      { field: "Usuario y Contraseña", whereToFind: "Correo completo + contraseña del buzón (o clave de aplicación en Gmail)" },
    ],
  },
  {
    id: "ia",
    number: "03",
    title: "Agente de Inteligencia Artificial (Google Gemini API)",
    subtitle: "Activa respuestas inteligentes 24/7, transcripción de notas de voz, borradores y extracción de proformas.",
    badge: "GOOGLE GEMINI IA",
    prerequisites: [
      "Una cuenta de Google para generar tu API Key en Google AI Studio.",
    ],
    steps: [
      {
        title: "Generar tu API Key en Google AI Studio",
        link: { label: "Abrir Google AI Studio (API Keys)", url: "https://aistudio.google.com/apikey" },
        details: [
          "Inicia sesión con tu cuenta de Google y haz clic en «Create API key».",
          "Copia la llave generada (empieza con AIza...).",
        ],
      },
      {
        title: "Conectar la llave y elegir modo (24/7 vs Manual)",
        link: { label: "Abrir Pestaña Agente de IA", url: "https://impulsa-crm2.vercel.app/configuracion?tab=ai" },
        details: [
          "Entra a Conexiones y empresa → pestaña «Agente de IA», pega tu API Key y guarda.",
          "Elige arriba si deseas trabajar en «IA Automática 24/7» o en «Respuesta Manual Total».",
          "Pulsa «Probar Conexión IA (Gemini)» para confirmar que responde correctamente.",
        ],
      },
      {
        title: "Cargar políticas y precios en Conocimiento y Docs",
        link: { label: "Abrir Conocimiento y Docs", url: "https://impulsa-crm2.vercel.app/conocimiento" },
        details: [
          "Agrega documentos con tu horario, ubicación, cuentas bancarias, garantías y preguntas frecuentes.",
        ],
      },
    ],
    crmFields: [
      { field: "API Key", whereToFind: "Google AI Studio (aistudio.google.com/apikey)" },
      { field: "Modelo", whereToFind: "gemini-flash-lite-latest (recomendado)" },
      { field: "Modo Global", whereToFind: "IA Automática 24/7 o Respuesta Manual Total (1 clic en Bandeja o Configuración)" },
    ],
  },
  {
    id: "vanguardia",
    number: "04",
    title: "VoIP WhatsApp, Webhooks (Odoo / n8n / Zapier), Tarjeta y Facturación CR 4.4",
    subtitle: "Activa llamadas de voz WebRTC en WhatsApp, conectores externos, pagos con tarjeta y Factura Electrónica 4.4 nativa.",
    badge: "VOIP · API · HACIENDA 4.4",
    prerequisites: [
      "Tener conectado tu número de WhatsApp Business (para VoIP WhatsApp).",
      "Para Facturación Electrónica CR 4.4: llave criptográfica (.p12), PIN y credenciales ATV de Hacienda.",
    ],
    steps: [
      {
        title: "Activar VoIP Oficial de WhatsApp y Webhooks de Salida",
        link: { label: "Abrir Pestaña Vanguardia", url: "https://impulsa-crm2.vercel.app/configuracion?tab=vanguardia" },
        details: [
          "En Conexiones y empresa → pestaña «Vanguardia», pulsa «📞 Activar Llamadas WA» para habilitar llamadas WebRTC con grabación y resumen IA.",
          "En la misma pestaña puedes configurar tu «Webhook de Salida» (Odoo / n8n / Zapier / Make) y generar tu API Key pública para recibir leads externos en /api/v1/leads.",
          "También puedes configurar tu pasarela de Pagos con Tarjeta (Tilopay, Onvo Pay, BAC Compra-Click o Stripe).",
        ],
      },
      {
        title: "Configurar Facturación Electrónica CR 4.4 (Hacienda Nativa)",
        link: { label: "Abrir Facturación CR 4.4", url: "https://impulsa-crm2.vercel.app/facturacion" },
        details: [
          "Entra a Facturación CR 4.4 (/facturacion) → pestaña «Configuración».",
          "Completa los datos del emisor, elige Pruebas (Sandbox) o Producción, sube tu archivo .p12 + PIN y guarda tus credenciales ATV.",
          "Pulsa «Probar Conexión ATV» y emite tu primer comprobante electrónico con búsqueda CABYS oficial.",
        ],
      },
    ],
    crmFields: [
      { field: "VoIP WhatsApp + Webhooks + API Key", whereToFind: "Conexiones y empresa → Pestaña Vanguardia" },
      { field: "Llave .p12 + PIN + Credenciales ATV", whereToFind: "Facturación CR 4.4 (/facturacion) → Pestaña Configuración" },
    ],
  },
];

export const TROUBLESHOOTING_ROWS = [
  {
    error: "(#131058) Hello World templates can only be sent from Public Test Numbers",
    cause: "Tu número ya es real de producción; Meta bloquea la plantilla demo hello_world.",
    fix: "No es un fallo de conexión. Escribe un WhatsApp desde otro teléfono hacia tu número empresarial para abrir la ventana gratis de 24h y usa «Enviar Texto Libre».",
  },
  {
    error: "(#131042) Business eligibility payment issue",
    cause: "Falta registrar una tarjeta de pago en la cuenta de WhatsApp Business en Meta.",
    fix: "Entra a Meta Business → Facturación → agrega una tarjeta. Responder dentro de 24 horas sigue siendo gratuito.",
  },
  {
    error: "No entran mensajes de WhatsApp, Messenger o Instagram al CRM",
    cause: "Permisos vencidos o webhook pendiente de actualizar.",
    fix: "Entra a Conexiones y empresa → Meta Cloud API & WhatsApp y pulsa «Reconectar / Actualizar Meta (1 clic)», luego usa «Verificar WhatsApp».",
  },
  {
    error: "Error de autenticación al conectar Gmail (SMTP/IMAP)",
    cause: "Google bloquea contraseñas normales para conexiones IMAP/SMTP.",
    fix: "Activa verificación en 2 pasos y crea una Contraseña de Aplicación de 16 letras en https://myaccount.google.com/apppasswords.",
  },
  {
    error: "No autorizado. Inicia sesión. (401)",
    cause: "La sesión venció o cambió la contraseña/clave secreta del servidor.",
    fix: "Recarga la página e inicia sesión de nuevo con tu correo y contraseña.",
  },
];
