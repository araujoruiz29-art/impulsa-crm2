"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
} from "lucide-react";

interface DayCell {
  date: string;
  bookedUnits: number;
  availableUnits: number;
  occupancyPct: number;
  bookings: Array<{
    code: string;
    guestName: string;
    status: string;
    directTotal: number;
  }>;
}

interface RoomRow {
  roomId: string;
  name: string;
  code: string;
  baseRate: number;
  totalUnits: number;
  daily: DayCell[];
}

export default function StayCalendarioPage() {
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [days, setDays] = useState<string[]>([]);
  const [matrix, setMatrix] = useState<RoomRow[]>([]);
  const [workspaceId, setWorkspaceId] = useState("default");
  const [hotelName, setHotelName] = useState("Mi Hotel");
  const [loading, setLoading] = useState(true);
  const [copiedIcal, setCopiedIcal] = useState(false);

  const loadCalendar = async (start: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/hotel/calendar?start=${encodeURIComponent(start)}&days=14`);
      if (res.ok) {
        const d = await res.json();
        setDays(d.days || []);
        setMatrix(d.matrix || []);
        setWorkspaceId(d.workspaceId || "default");
        setHotelName(d.hotelName || "Mi Hotel");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCalendar(startDate);
  }, [startDate]);

  const shiftDays = (delta: number) => {
    const dt = new Date(`${startDate}T00:00:00Z`);
    dt.setUTCDate(dt.getUTCDate() + delta);
    setStartDate(dt.toISOString().slice(0, 10));
  };

  const icalUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/hotel/ical/${encodeURIComponent(workspaceId)}`
      : `/api/hotel/ical/${workspaceId}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 uppercase tracking-wider">
            <CalendarDays className="w-3.5 h-3.5" /> StaySuite · Disponibilidad & Sincronización iCal
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">
            Calendario de Ocupación (14 días) · {hotelName}
          </h1>
          <p className="text-sm text-slate-500">
            Visualiza unidades disponibles por categoría y exporta tu feed iCal (.ics) hacia Booking.com, Airbnb o Expedia.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => shiftDays(-7)}
            className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 font-bold"
          />
          <button
            type="button"
            onClick={() => shiftDays(7)}
            className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => loadCalendar(startDate)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 font-bold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Actualizar
          </button>
        </div>
      </div>

      {/* iCal Sync Card */}
      <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        <div className="space-y-0.5">
          <div className="font-extrabold text-indigo-950">
            🔗 Enlace iCal (.ics) para evitar overbooking en Booking.com / Airbnb / Expedia
          </div>
          <div className="font-mono text-[11px] text-indigo-800 break-all">{icalUrl}</div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(icalUrl);
              setCopiedIcal(true);
              setTimeout(() => setCopiedIcal(false), 2500);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
          >
            {copiedIcal ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedIcal ? "Copiado" : "Copiar URL iCal"}
          </button>
          <a
            href={icalUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-indigo-200 text-indigo-900 font-bold hover:bg-indigo-100/50"
          >
            Abrir .ics <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Occupancy Matrix */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-10 flex items-center justify-center text-slate-500 gap-2 text-xs">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-600" /> Generando matriz de ocupación...
          </div>
        ) : matrix.length === 0 ? (
          <div className="p-10 text-center text-slate-400 text-xs space-y-2">
            <div className="font-bold text-slate-700">No hay categorías de habitación activas todavía.</div>
            <Link href="/stay/habitaciones" className="inline-block px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold">
              Ir a Habitaciones y Tarifas
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-950 text-white">
                  <th className="py-3 px-4 text-left sticky left-0 bg-slate-950 min-w-[210px]">
                    Habitación (Unidades)
                  </th>
                  {days.map((d) => (
                    <th key={d} className="py-2.5 px-2 text-center font-bold text-[10px] min-w-[66px]">
                      <div>{d.slice(5)}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {matrix.map((row) => (
                  <tr key={row.roomId}>
                    <td className="py-3 px-4 sticky left-0 bg-white border-r border-slate-200">
                      <div className="font-extrabold text-slate-900">{row.name}</div>
                      <div className="text-[10px] text-slate-500">
                        {row.totalUnits} uds · ${row.baseRate}/noche
                      </div>
                    </td>
                    {row.daily.map((cell) => (
                      <td
                        key={cell.date}
                        title={
                          cell.bookings.length > 0
                            ? cell.bookings.map((b) => `${b.code}: ${b.guestName}`).join("\n")
                            : "100% disponible"
                        }
                        className="p-1.5 text-center border-r border-slate-100"
                      >
                        <div
                          className={`rounded-lg py-1.5 px-1 font-extrabold text-[11px] ${
                            cell.availableUnits === 0
                              ? "bg-rose-600 text-white"
                              : cell.bookedUnits > 0
                              ? "bg-amber-100 text-amber-900 border border-amber-300"
                              : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {cell.availableUnits}/{row.totalUnits}
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
