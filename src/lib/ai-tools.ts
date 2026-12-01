import { getCompanySettings, prisma } from "./prisma";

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

function getNowCR(): Date {
  // Costa Rica is UTC-6 year-round
  const now = new Date();
  return new Date(now.getTime() - 6 * 3600 * 1000);
}

export function validateDateStrict(year: number, month: number, day: number): {
  valid: boolean;
  dateStr?: string;
  error?: string;
} {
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
  const [y, m, d] = dateStr.split("-").map(Number);
  const check = validateDateStrict(y, m, d);
  if (!check.valid) {
    return { ok: false as const, error: check.error || "Fecha inválida.", availableSlots: [] as string[], occupiedSlots: [] as string[] };
  }

  const company = await getCompanySettings(workspaceId);
  const cfg = parseBookingHours(company.bookingHoursJson);
  const dayStartUtc = new Date(`${dateStr}T00:00:00-06:00`);
  const dayEndUtc = new Date(`${dateStr}T23:59:59-06:00`);
  const dow = new Date(`${dateStr}T12:00:00-06:00`).getDay();

  const dayLabel = new Date(`${dateStr}T12:00:00-06:00`).toLocaleDateString("es-CR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Costa_Rica",
  });

  if (!cfg.days.includes(dow)) {
    return {
      ok: true as const,
      closed: true,
      date: dateStr,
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

  const occupiedSet = new Set<string>();
  for (const b of bookings) {
    const crTime = new Date(b.startsAt.getTime() - 6 * 3600 * 1000);
    const hhmm = crTime.toISOString().slice(11, 16);
    occupiedSet.add(hhmm);
  }

  const startMin = toMinutes(cfg.start);
  const endMin = toMinutes(cfg.end);
  const availableSlots: string[] = [];
  const occupiedSlots: string[] = [];

  for (let t = startMin; t + cfg.slotMinutes <= endMin; t += cfg.slotMinutes) {
    const slot = fromMinutes(t);
    if (occupiedSet.has(slot)) occupiedSlots.push(slot);
    else availableSlots.push(slot);
  }

  return {
    ok: true as const,
    closed: false,
    date: dateStr,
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
}) {
  const avail = await checkAvailability(params.workspaceId, params.dateStr);
  if (!avail.ok) {
    return { ok: false as const, error: avail.error, availableSlots: [] as string[] };
  }
  if (avail.closed) {
    return {
      ok: false as const,
      error: `El ${avail.dayLabel} (${params.dateStr}) está cerrado para citas.`,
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

  const startsAt = new Date(`${params.dateStr}T${params.timeStr}:00-06:00`);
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
      notes: "Agendada automáticamente por Agente IA",
    },
  });

  await Promise.all([
    prisma.activity.create({
      data: {
        workspaceId: params.workspaceId,
        clientId: params.clientId || null,
        type: "CITA",
        title: `Cita IA: ${booking.customerName} (${params.timeStr})`,
        description: `${booking.serviceName} · ${params.dateStr} ${params.timeStr}`,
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
        summary: `Cita confirmada por IA para ${booking.customerName} el ${params.dateStr} a las ${params.timeStr}`,
      },
    }),
  ]);

  return {
    ok: true as const,
    booking: {
      id: booking.id,
      date: params.dateStr,
      dayLabel: avail.dayLabel,
      time: params.timeStr,
      customerName: booking.customerName,
    },
  };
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
  // Avoid matching a day number unless it has : or am/pm or "a las"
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
  clientName?: string;
  clientPhone?: string;
}): Promise<{
  handled: boolean;
  reply?: string;
  availabilityContext?: string;
  fallbackReply?: string;
}> {
  const lower = params.userMessage.toLowerCase();
  const dateParsed = extractDateFromText(lower);

  if (dateParsed.invalidError) {
    return { handled: true, reply: `⚠️ ${dateParsed.invalidError} Por favor indícame una fecha válida.` };
  }

  const wantsBooking =
    /\b(cita|agendar|agenda|reservar|reserva|disponibilidad|horario|horarios|espacio|espacios|turno|reunion|reunión)\b/.test(
      lower
    );
  if (!wantsBooking) {
    return { handled: false };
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
    });
    if (res.ok) {
      return {
        handled: true,
        reply: `✅ ¡Cita confirmada!\n• Fecha: **${res.booking.dayLabel}** (${res.booking.date})\n• Hora: **${res.booking.time}**\n• Código: \`${res.booking.id.slice(-6).toUpperCase()}\`\n\nTe esperamos. Si necesitas cambiarla, avísanos por aquí.`,
      };
    }
    const alt = res.availableSlots.length > 0 ? `\n\nHorarios disponibles ese día: ${res.availableSlots.join(", ")}.` : "";
    return { handled: true, reply: `${res.error}${alt}` };
  }

  const avail = await checkAvailability(params.workspaceId, targetDate);
  if (!avail.ok) {
    return { handled: true, reply: `⚠️ ${avail.error}` };
  }
  if (avail.closed) {
    return {
      handled: false,
      availabilityContext: `DISPONIBILIDAD REAL DE AGENDA: El ${avail.dayLabel} (${avail.date}) está cerrado para citas.`,
      fallbackReply: `El ${avail.dayLabel} (${avail.date}) no atendemos citas. ¿Qué otro día te gustaría agendar?`,
    };
  }

  const freeList = avail.availableSlots.slice(0, 10).join(", ") || "Ninguno";
  return {
    handled: false,
    availabilityContext: `DISPONIBILIDAD REAL DE AGENDA para ${avail.dayLabel} (${avail.date}):\n- Horarios LIBRES: ${freeList}\n- Horarios OCUPADOS: ${avail.occupiedSlots.join(", ") || "Ninguno"}\n(Si el cliente elige una hora libre, indícale que escriba "Agendar [fecha] a las [hora]" para confirmarla al instante).`,
    fallbackReply: `Para el *${avail.dayLabel}* (${avail.date}) tenemos estos espacios libres:\n${freeList}\n\nDime a qué hora prefieres (ej. *"Agendar ${avail.date} a las ${avail.availableSlots[0] || "10:00"}"*) y te la confirmo de una vez.`,
  };
}
