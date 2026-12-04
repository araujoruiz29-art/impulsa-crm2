"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  BadgePercent,
  BedDouble,
  Calendar,
  CheckCircle2,
  Loader2,
  Send,
  Sparkles,
  Users,
  X,
} from "lucide-react";

interface QuoteOption {
  roomId: string;
  name: string;
  subtitle: string;
  beds: string;
  sizeSqm: number;
  imageUrl: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  adults: number;
  children: number;
  seasonApplied: string;
  nightlyRate: number;
  directTotal: number;
  bookingTotal: number;
  guestSavings: number;
  guestSavingsPct: number;
}

interface ChatMessage {
  id: string;
  sender: "guest" | "ai";
  text: string;
  quotes?: QuoteOption[];
  confirmedBooking?: {
    code: string;
    roomName: string;
    checkIn: string;
    checkOut: string;
    nights: number;
    directTotal: number;
    guestSavings: number;
  };
  time: string;
}

interface HotelConfig {
  workspaceId: string;
  name: string;
  city: string;
  country: string;
  stars: number;
  currency: string;
  directBenefits: string;
  botName: string;
  botWelcomeMessage: string;
}

function getDefaultDates() {
  const d1 = new Date();
  d1.setDate(d1.getDate() + 14);
  const d2 = new Date(d1);
  d2.setDate(d2.getDate() + 3);
  return { checkIn: d1.toISOString().slice(0, 10), checkOut: d2.toISOString().slice(0, 10) };
}

export function HotelWebchatWidget({
  workspaceId,
  mode = "embedded",
}: {
  workspaceId: string;
  mode?: "embedded" | "standalone";
}) {
  const [hotel, setHotel] = useState<HotelConfig | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [clientId, setClientId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [quickReplies, setQuickReplies] = useState<string[]>([
    "Cotizar 3 noches para 2 adultos",
    "Viaje familiar: 2 adultos y 2 niños",
    "Check rates in English",
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const def = getDefaultDates();
  const [checkIn, setCheckIn] = useState(def.checkIn);
  const [checkOut, setCheckOut] = useState(def.checkOut);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);

  const [bookingQuote, setBookingQuote] = useState<QuoteOption | null>(null);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [specialRequests, setSpecialRequests] = useState("");
  const [bookingLoading, setBookingLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(`/api/hotel/widget?workspace=${encodeURIComponent(workspaceId)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.property) {
          setHotel(d.property);
          setMessages([
            {
              id: "welcome",
              sender: "ai",
              text: d.property.botWelcomeMessage,
              time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            },
          ]);
        }
      })
      .catch(() => {});
  }, [workspaceId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, bookingQuote]);

  const sendMessage = async (text: string, withExplicitDates = false) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setMessages((prev) => [...prev, { id: "g-" + Date.now(), sender: "guest", text: trimmed, time: now }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/hotel/widget", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "chat",
          workspaceId,
          conversationId,
          clientId,
          message: trimmed,
          ...(withExplicitDates ? { checkIn, checkOut, adults, children } : {}),
        }),
      });
      const d = await res.json();
      if (d.conversationId) setConversationId(d.conversationId);
      if (d.clientId) setClientId(d.clientId);
      if (Array.isArray(d.quickReplies) && d.quickReplies.length > 0) setQuickReplies(d.quickReplies);
      setMessages((prev) => [
        ...prev,
        {
          id: d.messageId || "a-" + Date.now(),
          sender: "ai",
          text: d.replyText || d.error || "Gracias por escribirnos. ¿Para qué fechas te gustaría cotizar?",
          quotes: d.quotes || [],
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: "e-" + Date.now(), sender: "ai", text: "Error temporal de conexión. Intenta nuevamente.", time: now },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingQuote || !guestName.trim() || bookingLoading) return;
    setBookingLoading(true);
    try {
      const res = await fetch("/api/hotel/widget", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "book",
          workspaceId,
          conversationId,
          clientId,
          roomId: bookingQuote.roomId,
          checkIn: bookingQuote.checkIn,
          checkOut: bookingQuote.checkOut,
          adults: bookingQuote.adults,
          children: bookingQuote.children,
          guestName,
          guestEmail,
          guestPhone,
          specialRequests,
        }),
      });
      const d = await res.json();
      if (d?.reservation) {
        setMessages((prev) => [
          ...prev,
          {
            id: "bk-" + Date.now(),
            sender: "ai",
            text: `🎉 ¡Listo ${guestName.split(" ")[0]}! Tu reserva directa quedó registrada con código ${d.reservation.code}.`,
            confirmedBooking: {
              code: d.reservation.code,
              roomName: d.reservation.roomName,
              checkIn: d.reservation.checkIn,
              checkOut: d.reservation.checkOut,
              nights: d.reservation.nights,
              directTotal: d.reservation.directTotal,
              guestSavings: d.reservation.guestSavings,
            },
            time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          },
        ]);
        setBookingQuote(null);
      }
    } finally {
      setBookingLoading(false);
    }
  };

  const currency = hotel?.currency || "USD";

  return (
    <div
      className={`flex flex-col bg-white overflow-hidden ${
        mode === "standalone"
          ? "h-screen w-full"
          : "h-[600px] rounded-3xl border border-slate-200 shadow-2xl"
      }`}
    >
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-900 text-white px-4 py-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-400 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-slate-950" />
          </div>
          <div className="min-w-0">
            <div className="font-extrabold text-sm truncate">
              {hotel?.botName || "Ember"} AI · {hotel?.name || "Reservas Directas"}
            </div>
            <div className="text-[11px] text-emerald-300 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              En línea 24/7 · Tarifa Directa Garantizada
            </div>
          </div>
        </div>
        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#C8B595]/20 text-[#C8B595] border border-[#C8B595]/40 shrink-0">
          0% OTA
        </span>
      </div>

      {/* Quick Date Picker Bar */}
      <div className="bg-slate-50 border-b border-slate-200 p-2.5 grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-[11px]">
        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 py-1">
          <Calendar className="w-3 h-3 text-indigo-600 shrink-0" />
          <input type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className="w-full text-[11px] bg-transparent outline-none" />
        </div>
        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 py-1">
          <Calendar className="w-3 h-3 text-indigo-600 shrink-0" />
          <input type="date" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className="w-full text-[11px] bg-transparent outline-none" />
        </div>
        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 py-1">
          <Users className="w-3 h-3 text-indigo-600 shrink-0" />
          <input type="number" min={1} max={8} value={adults} onChange={(e) => setAdults(Number(e.target.value))} className="w-full text-[11px] bg-transparent outline-none" title="Adultos" />
          <span className="text-slate-400 text-[10px]">Ad.</span>
        </div>
        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 py-1">
          <input type="number" min={0} max={6} value={children} onChange={(e) => setChildren(Number(e.target.value))} className="w-full text-[11px] bg-transparent outline-none" title="Niños" />
          <span className="text-slate-400 text-[10px]">Niñ.</span>
        </div>
        <button
          type="button"
          onClick={() => sendMessage(`Cotizar del ${checkIn} al ${checkOut} para ${adults} adultos y ${children} niños`, true)}
          className="col-span-2 sm:col-span-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold px-2.5 py-1.5"
        >
          Cotizar
        </button>
      </div>

      {/* Messages Area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50 text-xs">
        {messages.map((m) => (
          <div key={m.id} className={`flex flex-col ${m.sender === "guest" ? "items-end" : "items-start"}`}>
            <div
              className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 whitespace-pre-line leading-relaxed shadow-2xs ${
                m.sender === "guest"
                  ? "bg-indigo-600 text-white rounded-br-sm"
                  : "bg-white border border-slate-200 text-slate-800 rounded-bl-sm"
              }`}
            >
              {m.text}
            </div>

            {/* Room Quotes Carousel */}
            {m.quotes && m.quotes.length > 0 && (
              <div className="mt-2 w-full space-y-2">
                {m.quotes.map((q) => (
                  <div key={q.roomId} className="bg-white rounded-2xl border border-indigo-200 overflow-hidden shadow-xs">
                    {q.imageUrl && (
                      <img
                        src={q.imageUrl}
                        alt={q.name}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-28 object-cover"
                      />
                    )}
                    <div className="p-3 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-extrabold text-slate-900">{q.name}</div>
                          <div className="text-[10px] text-slate-500">
                            {q.beds} · {q.sizeSqm}m² · {q.nights} noches ({q.seasonApplied})
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-[10px] text-slate-400 line-through">Booking {hotel?.currency === "CRC" ? "₡" : "$"}{q.bookingTotal}</div>
                          <div className="text-sm font-black text-indigo-700">
                            {hotel?.currency === "CRC" ? "₡" : "$"}{q.directTotal} {currency}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-1.5 border-t border-slate-100">
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                          <BadgePercent className="w-3 h-3" /> Ahorras {hotel?.currency === "CRC" ? "₡" : "$"}{q.guestSavings} ({q.guestSavingsPct}%)
                        </span>
                        <button
                          type="button"
                          onClick={() => setBookingQuote(q)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 text-white font-extrabold text-[11px] hover:opacity-95"
                        >
                          <BedDouble className="w-3.5 h-3.5" /> Reservar Directo
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Booking Confirmation Card */}
            {m.confirmedBooking && (
              <div className="mt-2 w-full rounded-2xl bg-emerald-50 border border-emerald-300 p-3.5 text-emerald-950 space-y-1">
                <div className="font-black text-xs flex items-center gap-1.5 text-emerald-800">
                  <CheckCircle2 className="w-4 h-4" /> Reserva Confirmada · {m.confirmedBooking.code}
                </div>
                <div className="font-bold">{m.confirmedBooking.roomName}</div>
                <div className="text-[11px]">
                  {m.confirmedBooking.checkIn} → {m.confirmedBooking.checkOut} ({m.confirmedBooking.nights} noches)
                </div>
                <div className="text-[11px] font-extrabold">
                  Total Directo: {hotel?.currency === "CRC" ? "₡" : "$"}{m.confirmedBooking.directTotal} {currency} · Ahorro: {hotel?.currency === "CRC" ? "₡" : "$"}{m.confirmedBooking.guestSavings}
                </div>
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-white border border-slate-200 text-slate-500">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
            {hotel?.botName || "Ember"} está cotizando...
          </div>
        )}
      </div>

      {/* Inline Booking Confirmation Modal */}
      {bookingQuote && (
        <form onSubmit={handleConfirmBooking} className="p-3.5 bg-indigo-50 border-t border-indigo-200 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-extrabold text-indigo-950">
              Confirmar {bookingQuote.name} (${bookingQuote.directTotal} {currency})
            </span>
            <button type="button" onClick={() => setBookingQuote(null)}>
              <X className="w-4 h-4 text-slate-500" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            <input required placeholder="Tu nombre completo *" value={guestName} onChange={(e) => setGuestName(e.target.value)} className="sm:col-span-2 px-2.5 py-1.5 rounded-lg bg-white border border-indigo-200" />
            <input type="email" required placeholder="Correo electrónico *" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} className="px-2.5 py-1.5 rounded-lg bg-white border border-indigo-200" />
            <input required placeholder="WhatsApp *" value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)} className="px-2.5 py-1.5 rounded-lg bg-white border border-indigo-200" />
            <input placeholder="Solicitud especial (opcional)" value={specialRequests} onChange={(e) => setSpecialRequests(e.target.value)} className="sm:col-span-2 px-2.5 py-1.5 rounded-lg bg-white border border-indigo-200" />
          </div>
          <button
            type="submit"
            disabled={bookingLoading}
            className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold disabled:opacity-50"
          >
            {bookingLoading ? "Confirmando reserva..." : "Confirmar Reserva Directa (0% Comisión)"}
          </button>
        </form>
      )}

      {/* Quick Replies + Input */}
      <div className="p-2.5 border-t border-slate-200 bg-white space-y-2">
        <div className="flex flex-wrap gap-1.5">
          {quickReplies.slice(0, 3).map((qr) => (
            <button
              key={qr}
              type="button"
              onClick={() => sendMessage(qr, qr.toLowerCase().includes("cotiz") || qr.toLowerCase().includes("rate"))}
              className="px-2.5 py-1 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-[10px] font-bold transition"
            >
              {qr}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="flex items-center gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Escribe en español, English, português..."
            className="flex-1 px-3 py-2 rounded-xl bg-slate-100 text-xs outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-40"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
