import type {
  CompanySettings,
  HotelProfile,
  HotelRoomType,
  HotelSeasonalRate,
  KnowledgeDocument,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface RoomQuoteOption {
  roomId: string;
  code: string;
  name: string;
  subtitle: string;
  beds: string;
  sizeSqm: number;
  viewType: string;
  imageUrl: string;
  amenities: string[];
  maxAdults: number;
  maxChildren: number;
  availableUnits: number;
  checkIn: string;
  checkOut: string;
  nights: number;
  adults: number;
  children: number;
  seasonApplied: string;
  nightlyRate: number;
  subtotal: number;
  taxes: number;
  directTotal: number;
  otaEstimatedTotal: number;
  bookingTotal: number;
  expediaTotal: number;
  guestSavings: number;
  guestSavingsPct: number;
  otaCommissionSaved: number;
  directBenefits: string;
}

export type SupportedHotelLang = "es" | "en" | "pt" | "fr";

export interface HotelEmberReply {
  replyText: string;
  language: SupportedHotelLang;
  intent: "QUOTE" | "FAQ" | "GROUP_WEDDING" | "HUMAN_HANDOFF" | "GREETING" | "GENERAL";
  quotes: RoomQuoteOption[];
  extracted: {
    checkIn?: string;
    checkOut?: string;
    adults?: number;
    children?: number;
    segment?: string;
  };
  quickReplies: string[];
  needsHuman: boolean;
}

export async function getOrCreateHotelProfile(workspaceId: string): Promise<HotelProfile> {
  const existing = await prisma.hotelProfile.findUnique({ where: { id: workspaceId } });
  if (existing) return existing;
  return prisma.hotelProfile.create({
    data: {
      id: workspaceId,
      city: "Guanacaste",
      country: "Costa Rica",
      stars: 5,
    },
  });
}

export function parseISODate(dateStr: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function getDefaultStayDates() {
  const now = new Date();
  const checkIn = new Date(now);
  checkIn.setDate(checkIn.getDate() + 14);
  const checkOut = new Date(checkIn);
  checkOut.setDate(checkOut.getDate() + 3);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  return { checkIn: fmt(checkIn), checkOut: fmt(checkOut) };
}

export function calculateNights(checkIn: string, checkOut: string): number {
  const start = parseISODate(checkIn);
  const end = parseISODate(checkOut);
  if (!start || !end) return 2;
  const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, Math.min(diff, 30));
}

export function calculateRoomQuotes(params: {
  profile: HotelProfile;
  rooms: HotelRoomType[];
  seasonalRates: HotelSeasonalRate[];
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
}): RoomQuoteOption[] {
  const { profile, rooms, seasonalRates, checkIn, checkOut, adults, children } = params;
  const nights = calculateNights(checkIn, checkOut);

  const activeSeason = seasonalRates.find(
    (s) => s.active && checkIn >= s.startDate && checkIn <= s.endDate
  );
  const multiplier = activeSeason ? activeSeason.multiplier : 1.0;
  const seasonApplied = activeSeason ? activeSeason.name : "Tarifa Estándar Directa";

  const activeRooms = rooms.filter((r) => r.active);
  const eligible = activeRooms.filter(
    (r) => r.maxAdults >= adults && r.maxAdults + r.maxChildren >= adults + children
  );
  const pool = eligible.length > 0 ? eligible : activeRooms;

  return pool
    .map((room) => {
      const extraAdults = Math.max(0, adults - 2);
      const extraChildren = Math.max(0, children);
      const basePerNight =
        room.baseRate * multiplier +
        extraAdults * room.extraAdultRate +
        extraChildren * room.extraChildRate;

      const nightlyRate = Math.round(basePerNight);
      const subtotal = Math.round(nightlyRate * nights);
      const taxes = Math.round(subtotal * (profile.taxRate ?? 0.13));
      const directTotal = subtotal + taxes;

      const otaMarkup = 1 + Math.max(0.12, (profile.directDiscountPct || 12) / 100 + 0.05);
      const bookingTotal = Math.round(directTotal * otaMarkup);
      const expediaTotal = Math.round(directTotal * (otaMarkup + 0.025));
      const otaEstimatedTotal = bookingTotal;
      const guestSavings = Math.max(0, otaEstimatedTotal - directTotal);
      const guestSavingsPct = Math.round((guestSavings / Math.max(1, otaEstimatedTotal)) * 100);
      const otaCommissionSaved = Math.round(directTotal * ((profile.otaCommissionPct || 18) / 100));

      let amenities: string[] = [];
      try {
        amenities = JSON.parse(room.amenitiesJson || "[]");
      } catch {
        amenities = [];
      }

      return {
        roomId: room.id,
        code: room.code,
        name: room.name,
        subtitle: room.subtitle,
        beds: room.beds,
        sizeSqm: room.sizeSqm,
        viewType: room.viewType,
        imageUrl: room.imageUrl,
        amenities,
        maxAdults: room.maxAdults,
        maxChildren: room.maxChildren,
        availableUnits: Math.max(1, Math.min(room.totalUnits, 3)),
        checkIn,
        checkOut,
        nights,
        adults,
        children,
        seasonApplied,
        nightlyRate,
        subtotal,
        taxes,
        directTotal,
        otaEstimatedTotal,
        bookingTotal,
        expediaTotal,
        guestSavings,
        guestSavingsPct,
        otaCommissionSaved,
        directBenefits: profile.directBenefits,
      };
    })
    .sort((a, b) => a.directTotal - b.directTotal);
}

export function detectHotelLanguage(text: string): SupportedHotelLang {
  const t = text.toLowerCase();
  if (
    /\b(hello|hi|availability|book|booking|nights?|adults?|kids?|children|price|rate|breakfast|airport|wedding|check-in|pool|pet)\b/.test(
      t
    ) &&
    !/\b(hola|noches|adultos|precio|habitaci[oó]n|disponibilidad|desayuno)\b/.test(t)
  ) {
    return "en";
  }
  if (
    /\b(ol[aá]|quanto|custa|noites|caf[eé]|manh[aã]|casal|quartos?|disponibilidade|obrigad[oa]|reserva direta)\b/.test(
      t
    )
  ) {
    return "pt";
  }
  if (
    /\b(bonjour|salut|chambre|nuits?|prix|disponibilit[eé]|petit|d[eé]jeuner|merci|r[eé]server)\b/.test(
      t
    )
  ) {
    return "fr";
  }
  return "es";
}

function extractStayDetails(text: string) {
  const t = text.toLowerCase();
  let adults = 2;
  let children = 0;

  const adultsMatch = t.match(/(\d+)\s*(adultos?|adults?|personas?|people|guests?|pessoas|personnes)/);
  if (adultsMatch) adults = Math.min(8, Math.max(1, Number(adultsMatch[1])));

  const kidsMatch = t.match(/(\d+)\s*(ni[ñn]os?|kids?|children|menores|crian[çc]as|enfants)/);
  if (kidsMatch) children = Math.min(6, Math.max(0, Number(kidsMatch[1])));

  if (/\b(pareja|couple|casal|rom[aá]ntic|luna de miel|honeymoon)\b/.test(t)) {
    adults = 2;
    children = 0;
  }

  const isoDates = text.match(/\d{4}-\d{2}-\d{2}/g);
  let checkIn: string | undefined;
  let checkOut: string | undefined;

  if (isoDates && isoDates.length >= 2) {
    checkIn = isoDates[0];
    checkOut = isoDates[1];
  } else {
    const nightsMatch = t.match(/(\d+)\s*(noches?|nights?|noites?|nuits?)/);
    if (nightsMatch) {
      const n = Math.min(14, Math.max(1, Number(nightsMatch[1])));
      const def = getDefaultStayDates();
      checkIn = def.checkIn;
      const d = new Date(def.checkIn + "T00:00:00Z");
      d.setUTCDate(d.getUTCDate() + n);
      checkOut = d.toISOString().slice(0, 10);
    }
  }

  let segment = "PAREJA";
  if (/\b(boda|wedding|matrimonio|evento|fiesta|conferencia|retiro|corporativ)\b/.test(t)) {
    segment = "BODAS_EVENTOS";
  } else if (adults >= 6 || /\b(grupo|group|equipo|team)\b/.test(t)) {
    segment = "GRUPOS";
  } else if (children > 0 || /\b(familia|family|ni[ñn]os|kids)\b/.test(t)) {
    segment = "FAMILIA";
  }

  return { adults, children, checkIn, checkOut, segment };
}

function findRelevantDocs(text: string, docs: KnowledgeDocument[]): KnowledgeDocument[] {
  const norm = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  return docs
    .filter((d) => d.active)
    .map((doc) => {
      const words = (doc.title + " " + doc.category + " " + doc.content.slice(0, 240))
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .split(/[\s,.;:]+/)
        .filter((w) => w.length > 3);
      let score = 0;
      for (const w of words.slice(0, 40)) {
        if (norm.includes(w)) score += 1;
      }
      return { doc, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((x) => x.doc);
}

async function tryGeminiHotelReply(params: {
  apiKey: string;
  model: string;
  company: CompanySettings;
  profile: HotelProfile;
  userMessage: string;
  language: SupportedHotelLang;
  quotes: RoomQuoteOption[];
  docs: KnowledgeDocument[];
}): Promise<string | null> {
  const { apiKey, model, company, profile, userMessage, language, quotes, docs } = params;
  if (!apiKey) return null;

  const langLabel =
    language === "en" ? "English" : language === "pt" ? "Portuguese" : language === "fr" ? "French" : "Spanish";
  const currency = company.defaultCurrency || "USD";

  const quoteSummary = quotes
    .map(
      (q) =>
        `- ${q.name} (${q.beds}, ${q.sizeSqm}m²): Tarifa Directa $${q.directTotal} ${currency} (${q.nights} noches, $${q.nightlyRate}/noche + impuestos) vs Booking.com $${q.bookingTotal} (ahorro de $${q.guestSavings} / ${q.guestSavingsPct}%).`
    )
    .join("\n");

  const kbSummary = docs.map((d) => `[${d.category}] ${d.title}: ${d.content.slice(0, 400)}`).join("\n");

  const prompt = `Eres ${profile.botName}, la agente de reservas con IA 24/7 de ${company.brandName} (${profile.city}, ${profile.country}), impulsada por StaySuite CRM-AI.
Responde SIEMPRE en ${langLabel}, con tono cálido, experto en hospitalidad y enfocado en cerrar una RESERVA DIRECTA.
Beneficios directos: ${profile.directBenefits}.
Check-in: ${profile.checkInTime} | Check-out: ${profile.checkOutTime}.
NUNCA inventes precios. Usa únicamente estas cotizaciones reales:
${quoteSummary || "(Aún sin cotización solicitada)"}

Base de conocimiento oficial del hotel:
${kbSummary || "Usa información general de hospitalidad."}

Mensaje del viajero: ${userMessage}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model || "gemini-2.5-flash"}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.45, maxOutputTokens: 420 },
        }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    return typeof text === "string" && text.trim() ? text.trim() : null;
  } catch {
    return null;
  }
}

export async function generateHotelEmberReply(params: {
  company: CompanySettings;
  profile: HotelProfile;
  rooms: HotelRoomType[];
  seasonalRates: HotelSeasonalRate[];
  docs: KnowledgeDocument[];
  aiApiKey?: string;
  aiModel?: string;
  userMessage: string;
  explicitDates?: { checkIn?: string; checkOut?: string; adults?: number; children?: number };
}): Promise<HotelEmberReply> {
  const { company, profile, rooms, seasonalRates, docs, aiApiKey, aiModel, userMessage, explicitDates } = params;
  const language = detectHotelLanguage(userMessage);
  const t = userMessage.toLowerCase();
  const extracted = extractStayDetails(userMessage);

  const checkIn = explicitDates?.checkIn || extracted.checkIn;
  const checkOut = explicitDates?.checkOut || extracted.checkOut;
  const adults = explicitDates?.adults ?? extracted.adults;
  const children = explicitDates?.children ?? extracted.children;

  const wantsQuote =
    Boolean(explicitDates?.checkIn && explicitDates?.checkOut) ||
    /\b(precio|tarifa|disponib|cotiz|reserv|habitaci[oó]n|suite|villa|noches?|booking|expedia|cu[aá]nto|price|rate|availability|book|night|room|quanto|custa|quarto|chambre|prix)\b/.test(
      t
    );

  const needsHuman =
    extracted.segment === "BODAS_EVENTOS" ||
    extracted.segment === "GRUPOS" ||
    /\b(humano|agente|recepci[oó]n|hablar con|llamar|human|agent|front desk)\b/.test(t);

  const defDates = getDefaultStayDates();
  const useCheckIn = checkIn || defDates.checkIn;
  const useCheckOut = checkOut || defDates.checkOut;

  const quotes =
    wantsQuote && rooms.length > 0
      ? calculateRoomQuotes({
          profile,
          rooms,
          seasonalRates,
          checkIn: useCheckIn,
          checkOut: useCheckOut,
          adults,
          children,
        }).slice(0, 3)
      : [];

  const relevantDocs = findRelevantDocs(userMessage, docs);

  const geminiText = aiApiKey
    ? await tryGeminiHotelReply({
        apiKey: aiApiKey,
        model: aiModel || "gemini-2.5-flash",
        company,
        profile,
        userMessage,
        language,
        quotes,
        docs: relevantDocs,
      })
    : null;

  let replyText = geminiText || "";
  if (!replyText) {
    if (quotes.length > 0) {
      const best = quotes[0];
      replyText =
        language === "en"
          ? `Great news! Here are our live direct rates at **${company.brandName}** from **${best.checkIn}** to **${best.checkOut}** (${best.nights} nights, ${adults} adults${children ? `, ${children} kids` : ""}).\n\nBooking direct saves you up to **$${best.guestSavings} (${best.guestSavingsPct}%)** vs Booking.com, plus: *${profile.directBenefits}*. Click **"Reservar Directo"** on your favorite room!`
          : `¡Excelente! Aquí tienes nuestras tarifas directas en **${company.brandName}** del **${best.checkIn}** al **${best.checkOut}** (${best.nights} noches · ${adults} adultos${children ? ` y ${children} niños` : ""}).\n\nReservando directo ahorras hasta **$${best.guestSavings} (${best.guestSavingsPct}%)** frente a Booking.com e incluyes: *${profile.directBenefits}*. Elige tu habitación favorita abajo para confirmar al instante.`;
    } else if (relevantDocs.length > 0) {
      replyText = `${relevantDocs[0].content.slice(0, 480)}\n\n¿Te gustaría que te cotice fechas de estadía en **${company.brandName}** con tarifa directa?`;
    } else if (needsHuman) {
      replyText =
        language === "en"
          ? `I've alerted our Reservations Concierge at **${company.brandName}** so a specialist can assist you personally with your group or event request. Meanwhile, feel free to share your preferred dates and guest count!`
          : `¡Con gusto! Ya notifiqué a nuestro equipo de Recepción y Eventos en **${company.brandName}** para atenderte personalmente. Mientras tanto, indícame fechas y cantidad de personas para adelantar tu propuesta.`;
    } else {
      replyText =
        language === "en"
          ? `Welcome to **${company.brandName}**! I'm **${profile.botName} AI**, your 24/7 booking concierge. Select your check-in/check-out dates above or tell me how many nights and guests so I can show you our best direct rates (0% OTA fees).`
          : `¡Hola! Soy **${profile.botName} AI** de **${company.brandName}** (${profile.city}). Selecciona tus fechas arriba o dime cuántas noches y personas viajan para cotizarte en segundos con nuestra mejor tarifa directa garantizada.`;
    }
  }

  const quickReplies =
    language === "en"
      ? ["Quote 3 nights for 2 adults", "Family stay: 2 adults & 2 kids", "Check-in & breakfast info", "Speak with reception"]
      : ["Cotizar 3 noches para 2 adultos", "Viaje familiar: 2 adultos y 2 niños", "Horarios de check-in y desayuno", "Hablar con recepción"];

  return {
    replyText,
    language,
    intent: quotes.length > 0 ? "QUOTE" : needsHuman ? "HUMAN_HANDOFF" : relevantDocs.length > 0 ? "FAQ" : "GENERAL",
    quotes,
    extracted: { checkIn: useCheckIn, checkOut: useCheckOut, adults, children, segment: extracted.segment },
    quickReplies,
    needsHuman,
  };
}
