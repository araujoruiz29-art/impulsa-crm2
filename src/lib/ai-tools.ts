import { getCompanySettings, getIntegrationSettings, parseBankAccounts, prisma } from "./prisma";
import { formatMoney } from "./format";
import type { GeminiFunctionDeclaration, GeminiToolExecutionResult, GeminiToolTrace } from "./gemini";
import { appendClientMemoryFact } from "./ai-memory";

export type AiToolTrace = GeminiToolTrace;
export type AiToolResult = GeminiToolExecutionResult;

export interface AiToolContext {
  workspaceId: string;
  clientId?: string;
  clientName?: string;
  clientPhone?: string;
  clientCompany?: string;
  conversationId?: string;
  channel?: string;
  dryRun?: boolean;
}

export const AVAILABLE_DB_TOOLS = [
  {
    name: "buscar_catalogo",
    label: "Catálogo y precios",
    description: "Consulta productos, precios unitarios/mayoreo y stock real en BD.",
  },
  {
    name: "consultar_empresa_y_conocimiento",
    label: "Empresa y políticas",
    description: "Lee documentos de conocimiento, horarios, ubicación, SINPE y bancos.",
  },
  {
    name: "consultar_disponibilidad_citas",
    label: "Disponibilidad de agenda",
    description: "Valida fechas del calendario y consulta espacios libres en la Agenda.",
  },
  {
    name: "agendar_cita",
    label: "Agendar cita en BD",
    description: "Confirma y registra citas reales evitando choques de horario.",
  },
  {
    name: "consultar_estado_cotizaciones",
    label: "Estado de proformas",
    description: "Busca proformas/cotizaciones existentes, montos y saldo pendiente.",
  },
  {
    name: "crear_borrador_cotizacion",
    label: "Borrador de proforma",
    description: "Genera un borrador de cotización en BD con líneas y totales reales.",
  },
  {
    name: "escalar_a_vendedor",
    label: "Escalar a asesor humano",
    description: "Crea alerta de alta prioridad al vendedor y pausa el bot en el chat.",
  },
  {
    name: "guardar_memoria_cliente",
    label: "Memoria del cliente",
    description: "Guarda preferencias y datos clave del cliente a largo plazo en su ficha.",
  },
] as const;

export const GEMINI_AI_TOOLS: GeminiFunctionDeclaration[] = [
  {
    name: "buscar_catalogo",
    description:
      "Busca productos o servicios activos en el catálogo real de la empresa en la base de datos. Úsala siempre antes de dar precios, stock o recomendar productos.",
    parameters: {
      type: "OBJECT",
      properties: {
        query: {
          type: "STRING",
          description: "Palabra clave, nombre, categoría o SKU a buscar (déjalo vacío para listar categorías y destacados).",
        },
        category: {
          type: "STRING",
          description: "Categoría opcional para filtrar.",
        },
        limit: {
          type: "INTEGER",
          description: "Máximo de productos a devolver (por defecto 8, máximo 15).",
        },
      },
    },
  },
  {
    name: "consultar_empresa_y_conocimiento",
    description:
      "Consulta datos oficiales de la empresa (horarios, dirección, teléfono, WhatsApp, SINPE Móvil, cuentas IBAN) y documentos cargados en la Base de Conocimiento (políticas, entregas, garantías, horario navideño).",
    parameters: {
      type: "OBJECT",
      properties: {
        topic: {
          type: "STRING",
          description: "Tema a consultar, ej: horario, ubicacion, pagos, sinpe, envios, garantia.",
        },
      },
    },
  },
  {
    name: "consultar_disponibilidad_citas",
    description:
      "Consulta en la Agenda real de la base de datos los horarios disponibles y ocupados para una fecha específica en formato YYYY-MM-DD.",
    parameters: {
      type: "OBJECT",
      properties: {
        date: {
          type: "STRING",
          description: "Fecha exacta a consultar en formato YYYY-MM-DD (ej. 2026-12-04).",
        },
      },
      required: ["date"],
    },
  },
  {
    name: "agendar_cita",
    description:
      "Crea y confirma una cita real en la Agenda de la empresa después de validar disponibilidad. Nunca inventes disponibilidad sin verificarla.",
    parameters: {
      type: "OBJECT",
      properties: {
        date: {
          type: "STRING",
          description: "Fecha exacta en formato YYYY-MM-DD.",
        },
        time: {
          type: "STRING",
          description: "Hora exacta en formato 24h HH:MM (ej. 10:00 o 14:30).",
        },
        customerName: {
          type: "STRING",
          description: "Nombre del cliente que agenda.",
        },
        serviceName: {
          type: "STRING",
          description: "Motivo o servicio de la cita.",
        },
        customerPhone: {
          type: "STRING",
          description: "Teléfono del cliente si se conoce.",
        },
      },
      required: ["date", "time"],
    },
  },
  {
    name: "consultar_estado_cotizaciones",
    description:
      "Consulta proformas o cotizaciones registradas en la base de datos para el cliente actual o por número de proforma.",
    parameters: {
      type: "OBJECT",
      properties: {
        quoteNumber: {
          type: "INTEGER",
          description: "Número de proforma si el cliente lo menciona (ej. 1005).",
        },
        searchText: {
          type: "STRING",
          description: "Nombre de empresa, contacto o teléfono opcional para ubicar cotizaciones.",
        },
      },
    },
  },
  {
    name: "crear_borrador_cotizacion",
    description:
      "Crea un borrador de Factura Proforma en el CRM cuando el cliente solicita cotizar productos y cantidades concretas del catálogo.",
    parameters: {
      type: "OBJECT",
      properties: {
        itemsSummary: {
          type: "STRING",
          description: "Lista de productos y cantidades solicitadas (ej. '20 camisetas polo, 10 gorras').",
        },
        customerName: {
          type: "STRING",
          description: "Nombre o empresa del cliente.",
        },
        notes: {
          type: "STRING",
          description: "Notas adicionales (tallas, bordado, fecha requerida).",
        },
      },
      required: ["itemsSummary"],
    },
  },
  {
    name: "escalar_a_vendedor",
    description:
      "Notifica inmediatamente a un asesor humano creando una Alerta de Alta Prioridad en el CRM y pausando el bot en esta conversación. Úsala cuando el cliente quiera pagar ya, pida hablar con un humano o negocie un descuento especial.",
    parameters: {
      type: "OBJECT",
      properties: {
        reason: {
          type: "STRING",
          description: "Motivo breve del escalamiento.",
        },
        suggestedNextStep: {
          type: "STRING",
          description: "Siguiente paso recomendado para el asesor humano.",
        },
      },
      required: ["reason"],
    },
  },
  {
    name: "guardar_memoria_cliente",
    description:
      "Guarda un dato importante a largo plazo en la ficha del cliente (ej. talla habitual, dirección de entrega, método de pago preferido, empresa, gusto o requerimiento recurrente) para recordarlo en futuras conversaciones.",
    parameters: {
      type: "OBJECT",
      properties: {
        fact: {
          type: "STRING",
          description: "Resumen breve del dato a recordar sobre el cliente (máximo 200 caracteres).",
        },
      },
      required: ["fact"],
    },
  },
];

export const OPENAI_AI_TOOLS = GEMINI_AI_TOOLS.map((fn) => ({
  type: "function" as const,
  function: {
    name: fn.name,
    description: fn.description,
    parameters: {
      type: "object",
      properties: Object.fromEntries(
        Object.entries(fn.parameters.properties).map(([k, v]) => [
          k,
          {
            type: v.type.toLowerCase(),
            description: v.description,
            ...(v.enum ? { enum: v.enum } : {}),
          },
        ])
      ),
      required: fn.parameters.required || [],
    },
  },
}));

interface BookingHoursConfig {
  days: number[];
  start: string;
  end: string;
  slotMinutes: number;
}

const DEFAULT_HOURS: BookingHoursConfig = {
  days: [1, 2, 3, 4, 5],
  start: "08:00",
  end: "17:00",
  slotMinutes: 30,
};

const MONTHS_ES: Record<string, number> = {
  enero: 1,
  febrero: 2,
  marzo: 3,
  abril: 4,
  mayo: 5,
  junio: 6,
  julio: 7,
  agosto: 8,
  septiembre: 9,
  setiembre: 9,
  octubre: 10,
  noviembre: 11,
  diciembre: 12,
};

const WEEKDAYS_ES: Record<string, number> = {
  domingo: 0,
  lunes: 1,
  martes: 2,
  miercoles: 3,
  miércoles: 3,
  jueves: 4,
  viernes: 5,
  sabado: 6,
  sábado: 6,
};

export function getNowCR(): Date {
  // Costa Rica is UTC-6 year-round
  const now = new Date();
  return new Date(now.getTime() - 6 * 3600 * 1000);
}

export function validateDateStrict(year: number, month: number, day: number): {
  valid: boolean;
  dateStr?: string;
  error?: string;
} {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return { valid: false, error: "Formato de fecha inválido. Usa YYYY-MM-DD." };
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return { valid: false, error: `La fecha ${day}/${month}/${year} no existe en el calendario.` };
  }
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return { valid: false, error: `La fecha ${day}/${month}/${year} no existe en el calendario.` };
  }
  const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const todayStr = getNowCR().toISOString().slice(0, 10);
  if (dateStr < todayStr) {
    return { valid: false, error: `La fecha ${dateStr} ya pasó. Elige una fecha de hoy en adelante.` };
  }
  return { valid: true, dateStr };
}

function parseBookingHours(raw: string | undefined): BookingHoursConfig {
  try {
    const parsed = JSON.parse(raw || "{}");
    return {
      days: Array.isArray(parsed.days) && parsed.days.length > 0 ? parsed.days : DEFAULT_HOURS.days,
      start: typeof parsed.start === "string" ? parsed.start : DEFAULT_HOURS.start,
      end: typeof parsed.end === "string" ? parsed.end : DEFAULT_HOURS.end,
      slotMinutes: Number(parsed.slotMinutes) >= 15 ? Number(parsed.slotMinutes) : DEFAULT_HOURS.slotMinutes,
    };
  } catch {
    return DEFAULT_HOURS;
  }
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function fromMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export async function checkAvailability(workspaceId: string, dateStr: string) {
  const parts = String(dateStr || "").split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return {
      ok: false as const,
      error: `La fecha "${dateStr}" no tiene un formato válido (YYYY-MM-DD).`,
      availableSlots: [] as string[],
      occupiedSlots: [] as string[],
    };
  }
  const [y, m, d] = parts;
  const check = validateDateStrict(y, m, d);
  if (!check.valid || !check.dateStr) {
    return {
      ok: false as const,
      error: check.error || "Fecha inválida.",
      availableSlots: [] as string[],
      occupiedSlots: [] as string[],
    };
  }

  const normalizedDate = check.dateStr;
  const company = await getCompanySettings(workspaceId);
  const cfg = parseBookingHours(company.bookingHoursJson);
  const dayStartUtc = new Date(`${normalizedDate}T00:00:00-06:00`);
  const dayEndUtc = new Date(`${normalizedDate}T23:59:59-06:00`);
  const dow = new Date(`${normalizedDate}T12:00:00-06:00`).getDay();

  const dayLabel = new Date(`${normalizedDate}T12:00:00-06:00`).toLocaleDateString("es-CR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Costa_Rica",
  });

  if (!cfg.days.includes(dow)) {
    return {
      ok: true as const,
      closed: true,
      date: normalizedDate,
      dayLabel,
      slotMinutes: cfg.slotMinutes,
      availableSlots: [] as string[],
      occupiedSlots: [] as string[],
    };
  }

  const bookings = await prisma.booking.findMany({
    where: {
      workspaceId,
      status: { not: "CANCELADA" },
      startsAt: { gte: dayStartUtc, lte: dayEndUtc },
    },
    select: { startsAt: true, durationMinutes: true },
  });

  const occupiedRanges = bookings.map((b) => {
    const crTime = new Date(b.startsAt.getTime() - 6 * 3600 * 1000);
    const startMin = crTime.getUTCHours() * 60 + crTime.getUTCMinutes();
    const dur = Math.max(15, b.durationMinutes || cfg.slotMinutes);
    return { start: startMin, end: startMin + dur };
  });

  const startMin = toMinutes(cfg.start);
  const endMin = toMinutes(cfg.end);
  const availableSlots: string[] = [];
  const occupiedSlots: string[] = [];

  for (let t = startMin; t + cfg.slotMinutes <= endMin; t += cfg.slotMinutes) {
    const slotEnd = t + cfg.slotMinutes;
    const isTaken = occupiedRanges.some((r) => t < r.end && slotEnd > r.start);
    const slot = fromMinutes(t);
    if (isTaken) occupiedSlots.push(slot);
    else availableSlots.push(slot);
  }

  return {
    ok: true as const,
    closed: false,
    date: normalizedDate,
    dayLabel,
    slotMinutes: cfg.slotMinutes,
    availableSlots,
    occupiedSlots,
  };
}

export async function bookAppointmentDeterministic(params: {
  workspaceId: string;
  dateStr: string;
  timeStr: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  serviceName?: string;
  clientId?: string;
  dryRun?: boolean;
}) {
  const avail = await checkAvailability(params.workspaceId, params.dateStr);
  if (!avail.ok) {
    return { ok: false as const, error: avail.error, availableSlots: [] as string[] };
  }
  if (avail.closed) {
    return {
      ok: false as const,
      error: `El ${avail.dayLabel} (${avail.date}) está cerrado para citas.`,
      availableSlots: [] as string[],
    };
  }
  if (!avail.availableSlots.includes(params.timeStr)) {
    return {
      ok: false as const,
      error: `La hora ${params.timeStr} del ${avail.dayLabel} no está disponible.`,
      availableSlots: avail.availableSlots.slice(0, 8),
    };
  }

  const startsAt = new Date(`${avail.date}T${params.timeStr}:00-06:00`);
  const existing = await prisma.booking.findFirst({
    where: {
      workspaceId: params.workspaceId,
      startsAt,
      status: { not: "CANCELADA" },
    },
  });
  if (existing) {
    return {
      ok: false as const,
      error: `Ese espacio (${params.timeStr}) acaba de ser reservado.`,
      availableSlots: avail.availableSlots.filter((s) => s !== params.timeStr).slice(0, 8),
    };
  }

  if (params.dryRun) {
    return {
      ok: true as const,
      dryRun: true,
      booking: {
        id: "SIM-BOOKING",
        date: avail.date,
        dayLabel: avail.dayLabel,
        time: params.timeStr,
        customerName: params.customerName || "Cliente Simulado",
      },
    };
  }

  const booking = await prisma.booking.create({
    data: {
      workspaceId: params.workspaceId,
      clientId: params.clientId || null,
      customerName: params.customerName || "Cliente WhatsApp",
      customerPhone: params.customerPhone || "",
      customerEmail: params.customerEmail || "",
      serviceName: params.serviceName || "Cita / Asesoría",
      startsAt,
      durationMinutes: avail.slotMinutes || 30,
      status: "CONFIRMADA",
      notes: "Agendada automáticamente por Agente IA 24/7",
    },
  });

  await Promise.all([
    prisma.activity.create({
      data: {
        workspaceId: params.workspaceId,
        clientId: params.clientId || null,
        type: "CITA",
        title: `Cita IA: ${booking.customerName} (${params.timeStr})`,
        description: `${booking.serviceName} · ${avail.date} ${params.timeStr}`,
        dueDate: startsAt,
        completed: false,
      },
    }),
    prisma.auditLog.create({
      data: {
        workspaceId: params.workspaceId,
        actorEmail: "ai-agent",
        actorRole: "SYSTEM",
        action: "AI_BOOKING_CREATED",
        entityType: "Booking",
        entityId: booking.id,
        summary: `Cita confirmada por IA para ${booking.customerName} el ${avail.date} a las ${params.timeStr}`,
      },
    }),
  ]);

  return {
    ok: true as const,
    dryRun: false,
    booking: {
      id: booking.id,
      date: avail.date,
      dayLabel: avail.dayLabel,
      time: params.timeStr,
      customerName: booking.customerName,
    },
  };
}

export async function executeAiDbTool(
  toolName: string,
  rawArgs: Record<string, unknown>,
  ctx: AiToolContext
): Promise<AiToolResult> {
  const t0 = Date.now();
  const workspaceId = ctx.workspaceId;
  const dryRun = Boolean(ctx.dryRun);

  try {
    if (toolName === "buscar_catalogo") {
      const query = String(rawArgs.query || "").trim().toLowerCase();
      const category = String(rawArgs.category || "").trim().toLowerCase();
      const limit = Math.min(Math.max(Number(rawArgs.limit) || 8, 1), 15);
      const [company, products] = await Promise.all([
        getCompanySettings(workspaceId),
        prisma.product.findMany({
          where: { workspaceId, active: true },
          orderBy: [{ category: "asc" }, { name: "asc" }],
          take: 100,
        }),
      ]);
      const curr = company.defaultCurrency === "USD" ? "USD" : "CRC";
      const tokens = query
        .split(/[^a-záéíóúñ0-9]+/)
        .filter((w) => w.length >= 2);

      let filtered = products;
      if (category) {
        filtered = filtered.filter((p) => p.category.toLowerCase().includes(category));
      }
      if (tokens.length > 0) {
        const scored = filtered
          .map((p) => {
            const hay = `${p.sku} ${p.name} ${p.category} ${p.description}`.toLowerCase();
            let score = 0;
            for (const tok of tokens) {
              if (hay.includes(tok)) score += 2;
              else if (tok.length >= 4 && hay.includes(tok.slice(0, 4))) score += 1;
            }
            return { p, score };
          })
          .filter((x) => x.score > 0)
          .sort((a, b) => b.score - a.score);
        if (scored.length > 0) {
          filtered = scored.map((s) => s.p);
        }
      }

      const categories = Array.from(new Set(products.map((p) => p.category).filter(Boolean)));
      const items = filtered.slice(0, limit).map((p) => ({
        id: p.id,
        sku: p.sku,
        name: p.name,
        category: p.category,
        price: p.price,
        priceFormatted: formatMoney(p.price, curr),
        wholesalePrice: p.wholesalePrice,
        wholesalePriceFormatted: p.wholesalePrice ? formatMoney(p.wholesalePrice, curr) : null,
        wholesaleMinQty: p.wholesaleMinQty,
        stock: p.stock,
        unit: p.unit,
        description: p.description.slice(0, 180),
      }));

      return {
        ok: true,
        summary: `Catálogo consultado (${items.length} de ${products.length} productos activos${query ? ` para "${query}"` : ""}).`,
        data: { currency: curr, totalActive: products.length, categories, items },
        durationMs: Date.now() - t0,
        dryRun,
      };
    }

    if (toolName === "consultar_empresa_y_conocimiento") {
      const topic = String(rawArgs.topic || "").trim().toLowerCase();
      const [company, integrations, docs] = await Promise.all([
        getCompanySettings(workspaceId),
        getIntegrationSettings(workspaceId),
        prisma.knowledgeDocument.findMany({
          where: { workspaceId, active: true },
          orderBy: { updatedAt: "desc" },
          take: 20,
        }),
      ]);
      const banks = parseBankAccounts(company.bankAccountsJson);
      const kbText = (integrations.aiKnowledgeBase || "").trim();
      const candidateDocs = [
        ...docs.map((d) => ({
          title: d.title,
          category: d.category,
          content: (d.content || "").replace(/<!--IMPULSA_TRAINING_JSON:[\s\S]*?-->/g, "").trim().slice(0, 2000),
        })),
        ...(kbText
          ? [
              {
                title: "Base de conocimiento",
                category: "Empresa",
                content: kbText.slice(0, 2000),
              },
            ]
          : []),
      ];
      const tokens = topic.split(/[^a-záéíóúñ0-9]+/).filter((w) => w.length >= 3);
      const matchedDocs =
        tokens.length > 0
          ? candidateDocs.filter((d) => {
              const hay = `${d.title} ${d.category} ${d.content}`.toLowerCase();
              return tokens.some((t) => hay.includes(t));
            })
          : candidateDocs;
      const selectedDocs = (matchedDocs.length > 0 ? matchedDocs : candidateDocs).slice(0, 6);

      return {
        ok: true,
        summary: `Datos de ${company.brandName} y ${selectedDocs.length} documento(s) de conocimiento consultados.`,
        data: {
          brandName: company.brandName,
          companyName: company.companyName,
          address: company.address,
          phone: company.phone,
          whatsapp: company.whatsapp,
          email: company.email,
          sinpePhone: company.sinpePhone,
          currency: company.defaultCurrency,
          taxMode: company.defaultTaxMode,
          paymentTerms: company.defaultPaymentTerms,
          bankAccounts: banks,
          documents: selectedDocs,
        },
        durationMs: Date.now() - t0,
        dryRun,
      };
    }

    if (toolName === "consultar_disponibilidad_citas") {
      const dateStr = String(rawArgs.date || "").trim() || getNowCR().toISOString().slice(0, 10);
      const avail = await checkAvailability(workspaceId, dateStr);
      if (!avail.ok) {
        return {
          ok: false,
          summary: avail.error,
          data: avail,
          durationMs: Date.now() - t0,
          dryRun,
        };
      }
      return {
        ok: true,
        summary: avail.closed
          ? `Agenda cerrada el ${avail.dayLabel} (${avail.date}).`
          : `${avail.availableSlots.length} espacios libres el ${avail.dayLabel} (${avail.date}).`,
        data: avail,
        durationMs: Date.now() - t0,
        dryRun,
      };
    }

    if (toolName === "agendar_cita") {
      const dateStr = String(rawArgs.date || "").trim();
      const timeStr = String(rawArgs.time || "").trim();
      const res = await bookAppointmentDeterministic({
        workspaceId,
        dateStr,
        timeStr,
        customerName: String(rawArgs.customerName || ctx.clientName || "Cliente WhatsApp"),
        customerPhone: String(rawArgs.customerPhone || ctx.clientPhone || ""),
        serviceName: String(rawArgs.serviceName || "Cita / Asesoría"),
        clientId: ctx.clientId,
        dryRun,
      });
      if (!res.ok) {
        return {
          ok: false,
          summary: res.error,
          data: res,
          durationMs: Date.now() - t0,
          dryRun,
        };
      }
      return {
        ok: true,
        summary: dryRun
          ? `[Simulación] Cita válida para ${res.booking.date} a las ${res.booking.time} (no guardada en BD).`
          : `Cita #${res.booking.id.slice(-6).toUpperCase()} creada para ${res.booking.date} a las ${res.booking.time}.`,
        data: res,
        durationMs: Date.now() - t0,
        dryRun,
      };
    }

    if (toolName === "consultar_estado_cotizaciones") {
      const quoteNumber = Number(rawArgs.quoteNumber) || 0;
      const searchText = String(rawArgs.searchText || ctx.clientCompany || ctx.clientName || "").trim();
      const phoneClean = String(ctx.clientPhone || "").replace(/\D/g, "");

      const whereOr: Array<Record<string, unknown>> = [];
      if (quoteNumber > 0) whereOr.push({ number: quoteNumber });
      if (ctx.clientId) whereOr.push({ clientId: ctx.clientId });
      if (phoneClean.length >= 8) whereOr.push({ clientPhone: { contains: phoneClean.slice(-8) } });
      if (searchText.length >= 3) {
        whereOr.push({ clientCompany: { contains: searchText } });
        whereOr.push({ clientContact: { contains: searchText } });
      }

      const quotes = await prisma.quote.findMany({
        where: whereOr.length > 0 ? { workspaceId, OR: whereOr } : { workspaceId },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          number: true,
          clientCompany: true,
          clientContact: true,
          status: true,
          currency: true,
          total: true,
          paidAmount: true,
          validity: true,
          issueDate: true,
        },
      });

      const formatted = quotes.map((q) => ({
        number: q.number,
        clientCompany: q.clientCompany,
        status: q.status,
        totalFormatted: formatMoney(q.total, q.currency === "USD" ? "USD" : "CRC"),
        paidFormatted: formatMoney(q.paidAmount, q.currency === "USD" ? "USD" : "CRC"),
        balanceFormatted: formatMoney(Math.max(0, q.total - q.paidAmount), q.currency === "USD" ? "USD" : "CRC"),
        validity: q.validity,
        publicUrl: `/proforma/${q.id}`,
      }));

      return {
        ok: true,
        summary:
          formatted.length > 0
            ? `Se encontraron ${formatted.length} proforma(s) (#${formatted.map((f) => f.number).join(", #")}).`
            : "No se encontraron proformas registradas para esta consulta.",
        data: { quotes: formatted },
        durationMs: Date.now() - t0,
        dryRun,
      };
    }

    if (toolName === "crear_borrador_cotizacion") {
      const itemsSummary = String(rawArgs.itemsSummary || "").trim();
      const customerName = String(rawArgs.customerName || ctx.clientCompany || ctx.clientName || "Cliente Prospecto").trim();
      const notes = String(rawArgs.notes || "").trim();

      const [company, products] = await Promise.all([
        getCompanySettings(workspaceId),
        prisma.product.findMany({ where: { workspaceId, active: true }, take: 80 }),
      ]);
      const curr = company.defaultCurrency === "USD" ? "USD" : "CRC";
      const lower = itemsSummary.toLowerCase();
      const clauses = lower.split(/[,.;\n]| y | e /).filter((c) => c.trim().length > 1);

      const matchedItems: Array<{
        productId: string | null;
        quantity: number;
        title: string;
        description: string;
        unitPrice: number;
        lineTotal: number;
      }> = [];
      const used = new Set<string>();

      for (const clause of clauses) {
        const qtyMatch = clause.match(/\b(\d+)\b/);
        const qty = qtyMatch ? Math.max(1, Math.min(10000, Number(qtyMatch[1]))) : 1;
        let best: (typeof products)[number] | null = null;
        let bestScore = 0;
        for (const p of products) {
          if (used.has(p.id)) continue;
          const words = `${p.name} ${p.category} ${p.sku}`
            .toLowerCase()
            .split(/[^a-záéíóúñ0-9]+/)
            .filter((w) => w.length >= 3);
          let score = 0;
          for (const w of words) {
            if (clause.includes(w)) score += 2;
            else if (w.length >= 4 && clause.includes(w.slice(0, 4))) score += 1;
          }
          if (score > bestScore) {
            bestScore = score;
            best = p;
          }
        }
        if (best && bestScore > 0) {
          used.add(best.id);
          const unitPrice =
            best.wholesalePrice && qty >= best.wholesaleMinQty ? best.wholesalePrice : best.price;
          matchedItems.push({
            productId: best.id,
            quantity: qty,
            title: best.name,
            description: best.description.slice(0, 200),
            unitPrice,
            lineTotal: unitPrice * qty,
          });
        }
      }

      if (matchedItems.length === 0) {
        return {
          ok: false,
          summary: "No se identificaron productos exactos del catálogo para crear el borrador.",
          data: { matched: 0, hint: "Usa buscar_catalogo primero o solicita al cliente especificar el producto." },
          durationMs: Date.now() - t0,
          dryRun,
        };
      }

      const sumLines = matchedItems.reduce((acc, it) => acc + it.lineTotal, 0);
      const taxRate = company.defaultTaxRate ?? 0.13;
      const taxMode = company.defaultTaxMode || "IVA_INCLUIDO";
      let subtotal = sumLines;
      let taxAmount = 0;
      let total = sumLines;

      if (taxMode === "DESGLOSADO") {
        taxAmount = Math.round(sumLines * taxRate * 100) / 100;
        total = subtotal + taxAmount;
      } else if (taxMode === "IVA_INCLUIDO") {
        subtotal = Math.round((sumLines / (1 + taxRate)) * 100) / 100;
        taxAmount = Math.round((sumLines - subtotal) * 100) / 100;
        total = sumLines;
      }

      if (dryRun) {
        return {
          ok: true,
          summary: `[Simulación] Borrador calculado (${matchedItems.length} línea(s) · Total ${formatMoney(total, curr)}, no guardado en BD).`,
          data: {
            dryRun: true,
            customerName,
            totalFormatted: formatMoney(total, curr),
            items: matchedItems,
          },
          durationMs: Date.now() - t0,
          dryRun: true,
        };
      }

      const quoteNum = company.nextQuoteNumber || 1001;
      const quote = await prisma.$transaction(async (tx) => {
        await tx.companySettings.update({
          where: { id: workspaceId },
          data: { nextQuoteNumber: quoteNum + 1 },
        });
        return tx.quote.create({
          data: {
            workspaceId,
            number: quoteNum,
            clientId: ctx.clientId || null,
            clientCompany: customerName,
            clientContact: ctx.clientName || customerName,
            clientPhone: ctx.clientPhone || "",
            seller: company.defaultSeller || "Agente IA",
            jobTitle: matchedItems.length === 1 ? matchedItems[0].title.slice(0, 48) : "COTIZACIÓN SOLICITADA POR CHAT",
            paymentTerms: company.defaultPaymentTerms || "CONTADO",
            validity: company.defaultValidity || "30 días",
            currency: curr,
            taxMode,
            taxRate,
            subtotal,
            taxAmount,
            total,
            status: "BORRADOR",
            notes: notes ? `Borrador IA: ${notes}` : "Borrador generado automáticamente por Agente IA 24/7.",
            items: {
              create: matchedItems.map((it, idx) => ({
                productId: it.productId,
                sortOrder: idx,
                quantity: it.quantity,
                title: it.title,
                description: it.description,
                unitPrice: it.unitPrice,
                lineTotal: it.lineTotal,
              })),
            },
          },
        });
      });

      await prisma.auditLog.create({
        data: {
          workspaceId,
          actorEmail: "ai-agent",
          actorRole: "SYSTEM",
          action: "AI_QUOTE_DRAFT_CREATED",
          entityType: "Quote",
          entityId: quote.id,
          summary: `Borrador de Proforma #${quote.number} creado por IA para ${customerName} (${formatMoney(total, curr)})`,
        },
      });

      return {
        ok: true,
        summary: `Borrador de Proforma #${quote.number} creado en BD (${formatMoney(total, curr)}).`,
        data: {
          quoteId: quote.id,
          number: quote.number,
          totalFormatted: formatMoney(total, curr),
          publicUrl: `/proforma/${quote.id}`,
          items: matchedItems,
        },
        durationMs: Date.now() - t0,
        dryRun: false,
      };
    }

    if (toolName === "escalar_a_vendedor") {
      const reason = String(rawArgs.reason || "Solicitud de atención humana").trim();
      const suggestedNextStep = String(
        rawArgs.suggestedNextStep || "Contactar al cliente inmediatamente desde la Bandeja."
      ).trim();

      if (dryRun) {
        return {
          ok: true,
          summary: `[Simulación] Escalamiento preparado: "${reason}" (alerta no guardada en BD).`,
          data: { dryRun: true, reason, suggestedNextStep, botPaused: true },
          durationMs: Date.now() - t0,
          dryRun: true,
        };
      }

      if (ctx.conversationId) {
        await prisma.conversation.update({
          where: { id: ctx.conversationId },
          data: { aiEnabled: false },
        }).catch(() => {});
      }

      const alert = await prisma.sellerAlert.create({
        data: {
          workspaceId,
          clientId: ctx.clientId || null,
          conversationId: ctx.conversationId || "",
          priority: "ALTA",
          title: `🤝 Escalamiento IA: ${ctx.clientCompany || ctx.clientName || "Cliente"}`,
          buyingSignals: reason,
          suggestedNextStep,
          score: 85,
        },
      });

      await prisma.activity.create({
        data: {
          workspaceId,
          clientId: ctx.clientId || null,
          type: "IA",
          title: `Escalamiento a asesor: ${reason.slice(0, 90)}`,
          description: suggestedNextStep,
          completed: false,
        },
      });

      return {
        ok: true,
        summary: `Alerta #${alert.id.slice(-5)} creada para el vendedor y bot pausado en la conversación.`,
        data: { alertId: alert.id, reason, suggestedNextStep, botPaused: true },
        durationMs: Date.now() - t0,
        dryRun: false,
      };
    }

    if (toolName === "guardar_memoria_cliente") {
      const fact = String(rawArgs.fact || "").trim();
      const res = await appendClientMemoryFact({
        workspaceId,
        clientId: ctx.clientId,
        fact,
        dryRun,
      });
      return {
        ok: res.ok,
        summary: res.summary,
        data: { saved: res.ok, fact, dryRun: Boolean(res.dryRun) },
        durationMs: Date.now() - t0,
        dryRun: Boolean(res.dryRun),
      };
    }

    return {
      ok: false,
      summary: `Herramienta desconocida: ${toolName}`,
      data: null,
      durationMs: Date.now() - t0,
      dryRun,
    };
  } catch (err) {
    return {
      ok: false,
      summary: err instanceof Error ? err.message : "Error ejecutando herramienta de BD.",
      data: null,
      durationMs: Date.now() - t0,
      dryRun,
    };
  }
}

function extractDateFromText(lower: string): { dateStr?: string; invalidError?: string } {
  const nowCR = getNowCR();
  const currentYear = nowCR.getUTCFullYear();

  // 1. "31 de febrero" / "15 de marzo"
  const esMatch = lower.match(/\b(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+de\s+(\d{4}))?\b/);
  if (esMatch) {
    const day = Number(esMatch[1]);
    const month = MONTHS_ES[esMatch[2]];
    const year = esMatch[3] ? Number(esMatch[3]) : currentYear;
    const v = validateDateStrict(year, month, day);
    return v.valid ? { dateStr: v.dateStr } : { invalidError: v.error };
  }

  // 2. YYYY-MM-DD
  const isoMatch = lower.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
  if (isoMatch) {
    const v = validateDateStrict(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
    return v.valid ? { dateStr: v.dateStr } : { invalidError: v.error };
  }

  // 3. DD/MM or DD/MM/YYYY
  const slashMatch = lower.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/);
  if (slashMatch) {
    const v = validateDateStrict(slashMatch[3] ? Number(slashMatch[3]) : currentYear, Number(slashMatch[2]), Number(slashMatch[1]));
    return v.valid ? { dateStr: v.dateStr } : { invalidError: v.error };
  }

  // 4. "hoy" / "mañana"
  if (/\bhoy\b/.test(lower)) {
    return { dateStr: nowCR.toISOString().slice(0, 10) };
  }
  if (/\b(mañana|manana)\b/.test(lower)) {
    const tom = new Date(nowCR.getTime() + 24 * 3600 * 1000);
    return { dateStr: tom.toISOString().slice(0, 10) };
  }

  // 5. Weekday name ("lunes", "jueves", etc.)
  for (const [name, targetDow] of Object.entries(WEEKDAYS_ES)) {
    if (new RegExp(`\\b${name}\\b`).test(lower)) {
      const todayDow = nowCR.getUTCDay();
      let diff = (targetDow - todayDow + 7) % 7;
      if (diff === 0) diff = 7;
      const target = new Date(nowCR.getTime() + diff * 24 * 3600 * 1000);
      return { dateStr: target.toISOString().slice(0, 10) };
    }
  }

  return {};
}

function extractTimeFromText(lower: string): string | undefined {
  // e.g. "14:30", "9:00 am", "3 pm", "a las 10"
  const m = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?\b/);
  if (!m) return undefined;
  const hasColon = Boolean(m[2]);
  const hasMeridiem = Boolean(m[3]);
  const hasALas = new RegExp(`a las\\s+${m[1]}\\b`).test(lower);
  if (!hasColon && !hasMeridiem && !hasALas) return undefined;

  let hour = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  const mer = (m[3] || "").replace(/\./g, "");
  if (mer === "pm" && hour < 12) hour += 12;
  if (mer === "am" && hour === 12) hour = 0;
  if (hour < 0 || hour > 23 || min < 0 || min > 59) return undefined;
  return `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

export async function runDeterministicBookingRouter(params: {
  workspaceId: string;
  userMessage: string;
  clientId?: string;
  clientName?: string;
  clientPhone?: string;
  dryRun?: boolean;
}): Promise<{
  handled: boolean;
  reply?: string;
  availabilityContext?: string;
  fallbackReply?: string;
  toolTraces: AiToolTrace[];
}> {
  const t0 = Date.now();
  const toolTraces: AiToolTrace[] = [];
  const lower = params.userMessage.toLowerCase();
  const dateParsed = extractDateFromText(lower);

  if (dateParsed.invalidError) {
    toolTraces.push({
      tool: "consultar_disponibilidad_citas",
      args: { rawText: params.userMessage.slice(0, 80) },
      ok: false,
      summary: dateParsed.invalidError,
      durationMs: Date.now() - t0,
      dryRun: params.dryRun,
    });
    return {
      handled: true,
      reply: `⚠️ ${dateParsed.invalidError} Por favor indícame una fecha válida.`,
      toolTraces,
    };
  }

  const wantsBooking =
    /\b(cita|agendar|agenda|reservar|reserva|disponibilidad|espacio|espacios|turno|reunion|reunión)\b/.test(lower) ||
    (/\b(horario|horarios)\b/.test(lower) && Boolean(dateParsed.dateStr));
  if (!wantsBooking) {
    return { handled: false, toolTraces };
  }

  const targetDate = dateParsed.dateStr || getNowCR().toISOString().slice(0, 10);
  const timeStr = extractTimeFromText(lower);
  const wantsConfirm = /\b(agendar|agenda|reservar|reserva|apartar|confirmar|quiero a las|para las)\b/.test(lower);

  if (dateParsed.dateStr && timeStr && wantsConfirm) {
    const res = await bookAppointmentDeterministic({
      workspaceId: params.workspaceId,
      dateStr: dateParsed.dateStr,
      timeStr,
      customerName: params.clientName || "Cliente WhatsApp",
      customerPhone: params.clientPhone,
      clientId: params.clientId,
      dryRun: params.dryRun,
    });
    toolTraces.push({
      tool: "agendar_cita",
      args: { date: dateParsed.dateStr, time: timeStr, customerName: params.clientName || "Cliente WhatsApp" },
      ok: res.ok,
      summary: res.ok
        ? params.dryRun
          ? `[Simulación] Cita validada para ${res.booking.date} ${res.booking.time}`
          : `Cita confirmada (${res.booking.date} ${res.booking.time})`
        : res.error,
      durationMs: Date.now() - t0,
      dryRun: params.dryRun,
    });
    if (res.ok) {
      const simNote = params.dryRun ? "\n*(Modo simulación segura: no se guardó en la Agenda real)*" : "";
      return {
        handled: true,
        reply: `✅ ¡Cita confirmada!\n• Fecha: **${res.booking.dayLabel}** (${res.booking.date})\n• Hora: **${res.booking.time}**\n• Código: \`${res.booking.id.slice(-6).toUpperCase()}\`${simNote}\n\nTe esperamos. Si necesitas cambiarla, avísanos por aquí.`,
        toolTraces,
      };
    }
    const alt = res.availableSlots.length > 0 ? `\n\nHorarios disponibles ese día: ${res.availableSlots.join(", ")}.` : "";
    return { handled: true, reply: `${res.error}${alt}`, toolTraces };
  }

  const avail = await checkAvailability(params.workspaceId, targetDate);
  toolTraces.push({
    tool: "consultar_disponibilidad_citas",
    args: { date: targetDate },
    ok: avail.ok,
    summary: !avail.ok
      ? avail.error
      : avail.closed
      ? `Cerrado el ${avail.dayLabel} (${avail.date})`
      : `${avail.availableSlots.length} espacios libres el ${avail.dayLabel} (${avail.date})`,
    durationMs: Date.now() - t0,
    dryRun: params.dryRun,
  });

  if (!avail.ok) {
    return { handled: true, reply: `⚠️ ${avail.error}`, toolTraces };
  }
  if (avail.closed) {
    return {
      handled: false,
      availabilityContext: `DISPONIBILIDAD REAL DE AGENDA: El ${avail.dayLabel} (${avail.date}) está cerrado para citas.`,
      fallbackReply: `El ${avail.dayLabel} (${avail.date}) no atendemos citas. ¿Qué otro día te gustaría agendar?`,
      toolTraces,
    };
  }

  const freeList = avail.availableSlots.slice(0, 10).join(", ") || "Ninguno";
  return {
    handled: false,
    availabilityContext: `DISPONIBILIDAD REAL DE AGENDA para ${avail.dayLabel} (${avail.date}):\n- Horarios LIBRES: ${freeList}\n- Horarios OCUPADOS: ${avail.occupiedSlots.join(", ") || "Ninguno"}\n(Si el cliente elige una hora libre, usa la herramienta agendar_cita o indícale que confirme fecha y hora).`,
    fallbackReply: `Para el *${avail.dayLabel}* (${avail.date}) tenemos estos espacios libres:\n${freeList}\n\nDime a qué hora prefieres (ej. *"Agendar ${avail.date} a las ${avail.availableSlots[0] || "10:00"}"*) y te la confirmo de una vez.`,
    toolTraces,
  };
}
