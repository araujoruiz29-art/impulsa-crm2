"use client";

import React, { useEffect, useState } from "react";
import {
  BadgePercent,
  BedDouble,
  Calculator,
  CalendarRange,
  Check,
  Code2,
  Copy,
  Loader2,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";

interface Room {
  id: string;
  code: string;
  name: string;
  subtitle: string;
  beds: string;
  sizeSqm: number;
  viewType: string;
  baseRate: number;
  maxAdults: number;
  maxChildren: number;
  totalUnits: number;
  imageUrl: string;
  amenitiesJson: string;
}

interface Season {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  multiplier: number;
  minNights: number;
}

interface HotelProfileData {
  id: string;
  city: string;
  country: string;
  stars: number;
  otaCommissionPct: number;
  directDiscountPct: number;
  directBenefits: string;
  checkInTime: string;
  checkOutTime: string;
  highlights: string;
  botName: string;
  botWelcomeMessage: string;
  sinpePhone: string;
  sinpeHolder: string;
  bankIban: string;
}

interface SimQuote {
  roomId: string;
  name: string;
  nights: number;
  seasonApplied: string;
  nightlyRate: number;
  directTotal: number;
  bookingTotal: number;
  expediaTotal: number;
  guestSavings: number;
  guestSavingsPct: number;
  otaCommissionSaved: number;
}

function getDefaultDates() {
  const d1 = new Date();
  d1.setDate(d1.getDate() + 14);
  const d2 = new Date(d1);
  d2.setDate(d2.getDate() + 3);
  return { checkIn: d1.toISOString().slice(0, 10), checkOut: d2.toISOString().slice(0, 10) };
}

export default function StayHabitacionesPage() {
  const [workspaceId, setWorkspaceId] = useState("default");
  const [hotelName, setHotelName] = useState("Mi Hotel");
  const [currency, setCurrency] = useState("USD");
  const [exchangeRate, setExchangeRate] = useState(515);
  const sym = currency === "CRC" ? "₡" : "$";
  const altAmount = (amt: number) =>
    currency === "USD"
      ? `₡${Math.round(amt * exchangeRate).toLocaleString("es-CR")}`
      : `$${(amt / Math.max(1, exchangeRate)).toFixed(2)} USD`;

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem("stay_exchange_rate") || "");
      if (saved > 0) setExchangeRate(saved);
    } catch {
      // ignore
    }
  }, []);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [profile, setProfile] = useState<HotelProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [copiedEmbed, setCopiedEmbed] = useState(false);

  const def = getDefaultDates();
  const [checkIn, setCheckIn] = useState(def.checkIn);
  const [checkOut, setCheckOut] = useState(def.checkOut);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [simQuotes, setSimQuotes] = useState<SimQuote[]>([]);
  const [simLoading, setSimLoading] = useState(false);

  const [showRoomModal, setShowRoomModal] = useState(false);
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [roomForm, setRoomForm] = useState({
    name: "",
    subtitle: "",
    beds: "1 Cama King",
    sizeSqm: 52,
    viewType: "Vista al Océano",
    baseRate: 245,
    maxAdults: 2,
    maxChildren: 1,
    totalUnits: 6,
    amenities: "Desayuno buffet, Wi-Fi fibra, A/C, Terraza privada",
    imageUrl: "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=900&q=80",
  });

  const openNewRoomModal = () => {
    setEditingRoomId(null);
    setRoomForm({
      name: "",
      subtitle: "",
      beds: "1 Cama King",
      sizeSqm: 52,
      viewType: "Vista al Jardín",
      baseRate: 195,
      maxAdults: 2,
      maxChildren: 1,
      totalUnits: 6,
      amenities: "Desayuno buffet, Wi-Fi fibra, A/C, Terraza privada",
      imageUrl: "",
    });
    setShowRoomModal(true);
  };

  const openEditRoomModal = (r: Room) => {
    let amList: string[] = [];
    try {
      amList = JSON.parse(r.amenitiesJson || "[]");
    } catch {
      amList = [];
    }
    setEditingRoomId(r.id);
    setRoomForm({
      name: r.name,
      subtitle: r.subtitle || "",
      beds: r.beds || "1 Cama King",
      sizeSqm: r.sizeSqm || 45,
      viewType: r.viewType || "Vista al Jardín",
      baseRate: r.baseRate || 195,
      maxAdults: r.maxAdults || 2,
      maxChildren: r.maxChildren || 0,
      totalUnits: r.totalUnits || 1,
      amenities: amList.join(", "),
      imageUrl: r.imageUrl || "",
    });
    setShowRoomModal(true);
  };

  const handleRoomPhotoUpload = (file: File) => {
    if (!file.type.startsWith("image/")) {
      setToast("❌ Selecciona una imagen JPG, PNG o WebP.");
      return;
    }
    setUploadingPhoto(true);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 900;
        const maxH = 600;
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
          setRoomForm((prev) => ({ ...prev, imageUrl: dataUrl }));
        }
        setUploadingPhoto(false);
      };
      img.onerror = () => setUploadingPhoto(false);
      img.src = String(reader.result || "");
    };
    reader.onerror = () => setUploadingPhoto(false);
    reader.readAsDataURL(file);
  };

  const [showSeasonModal, setShowSeasonModal] = useState(false);
  const [seasonForm, setSeasonForm] = useState({
    name: "Temporada Alta",
    startDate: `${new Date().getFullYear()}-12-15`,
    endDate: `${new Date().getFullYear() + 1}-01-10`,
    multiplier: 1.35,
    minNights: 3,
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/hotel/rooms");
      if (res.ok) {
        const d = await res.json();
        setWorkspaceId(d.workspaceId || "default");
        setHotelName(d.company?.brandName || "Mi Hotel");
        setCurrency(d.company?.currency || "USD");
        setRooms(d.rooms || []);
        setSeasons(d.seasonalRates || []);
        setProfile(d.profile || null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const runSimulator = async () => {
    setSimLoading(true);
    try {
      const res = await fetch("/api/hotel/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "simulate", checkIn, checkOut, adults, children }),
      });
      const d = await res.json();
      setSimQuotes(d.quotes || []);
    } finally {
      setSimLoading(false);
    }
  };

  const handleSeedStarter = async () => {
    setLoading(true);
    const res = await fetch("/api/hotel/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "seed_starter" }),
    });
    const d = await res.json();
    if (res.ok) setToast(d.message || "✅ Habitaciones y temporadas creadas.");
    await loadData();
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const isEdit = Boolean(editingRoomId);
    const res = await fetch("/api/hotel/rooms", {
      method: isEdit ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(isEdit ? { kind: "room", id: editingRoomId, ...roomForm } : roomForm),
    });
    if (res.ok) {
      setShowRoomModal(false);
      setEditingRoomId(null);
      setToast(isEdit ? "✅ Habitación actualizada correctamente." : "✅ Habitación creada correctamente.");
      loadData();
    }
  };

  const handleCreateSeason = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/hotel/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "season", ...seasonForm }),
    });
    if (res.ok) {
      setShowSeasonModal(false);
      setToast("✅ Temporada agregada.");
      loadData();
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const res = await fetch("/api/hotel/rooms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "profile", ...profile, currency }),
    });
    if (res.ok) {
      setToast("✅ Configuración hotelera guardada.");
    }
  };

  const embedCode =
    typeof window !== "undefined"
      ? `<script src="${window.location.origin}/api/hotel/embed.js?workspace=${encodeURIComponent(workspaceId)}" async></script>`
      : `<script src="https://impulsa-crm2.vercel.app/api/hotel/embed.js?workspace=${workspaceId}" async></script>`;

  if (loading && rooms.length === 0 && !profile) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
        Cargando habitaciones y tarifas...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 uppercase tracking-wider">
            <BedDouble className="w-3.5 h-3.5" /> StaySuite · Motor de Tarifas Directas
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">
            Habitaciones, Temporadas y Comparador OTA · {hotelName}
          </h1>
          <p className="text-sm text-slate-500">
            Ember AI usa estas habitaciones y multiplicadores de temporada para cotizar en tiempo real frente a Booking y Expedia.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {rooms.length === 0 && (
            <button
              type="button"
              onClick={handleSeedStarter}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-extrabold"
            >
              <Sparkles className="w-4 h-4" /> Cargar 3 habitaciones ejemplo
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowSeasonModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold"
          >
            <CalendarRange className="w-4 h-4 text-indigo-600" /> + Temporada
          </button>
          <button
            type="button"
            onClick={openNewRoomModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:opacity-95 text-white text-xs font-extrabold shadow-sm"
          >
            <Plus className="w-4 h-4" /> Nueva Habitación
          </button>
        </div>
      </div>

      {toast && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
          {toast}
        </div>
      )}

      {/* Live Rate & OTA Savings Simulator */}
      <div className="rounded-2xl bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white p-5 space-y-4 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-cyan-300 uppercase tracking-wider flex items-center gap-1.5">
              <Calculator className="w-4 h-4" /> Simulador en Vivo · Tarifa Directa vs Booking / Expedia
            </div>
            <p className="text-xs text-indigo-200/80 mt-0.5">
              Comprueba exactamente qué precios y ahorro mostrará Ember AI en Webchat y WhatsApp para estas fechas.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
          <div>
            <label className="text-[10px] font-bold text-indigo-200 uppercase">Check-in</label>
            <input
              type="date"
              value={checkIn}
              onChange={(e) => setCheckIn(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-white"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-indigo-200 uppercase">Check-out</label>
            <input
              type="date"
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-white"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-indigo-200 uppercase">Adultos</label>
            <input
              type="number"
              min={1}
              max={8}
              value={adults}
              onChange={(e) => setAdults(Number(e.target.value))}
              className="w-full mt-1 px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-white"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-indigo-200 uppercase">Niños</label>
            <input
              type="number"
              min={0}
              max={6}
              value={children}
              onChange={(e) => setChildren(Number(e.target.value))}
              className="w-full mt-1 px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-white"
            />
          </div>
          <div className="flex items-end col-span-2 sm:col-span-1">
            <button
              type="button"
              onClick={runSimulator}
              disabled={simLoading || rooms.length === 0}
              className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 text-slate-950 font-extrabold hover:opacity-95 disabled:opacity-40"
            >
              {simLoading ? "Calculando..." : "Simular Tarifa"}
            </button>
          </div>
        </div>

        {simQuotes.length > 0 && (
          <div className="grid md:grid-cols-3 gap-3 pt-2">
            {simQuotes.map((q) => (
              <div key={q.roomId} className="rounded-xl bg-white/10 border border-white/15 p-3.5 space-y-1.5 text-xs">
                <div className="font-extrabold text-sm">{q.name}</div>
                <div className="text-[11px] text-cyan-200">
                  {q.seasonApplied} · {q.nights} noches (${q.nightlyRate}/noche)
                </div>
                <div className="flex items-baseline justify-between pt-1">
                  <div>
                    <div className="text-[10px] text-slate-300 line-through">Booking: ${q.bookingTotal}</div>
                    <div className="text-[10px] text-slate-300 line-through">Expedia: {sym}{q.expediaTotal}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-black text-cyan-300">
                      {sym}{q.directTotal} <span className="text-[10px]">{currency}</span>
                    </div>
                    <div className="text-[10px] text-slate-300">≈ {altAmount(q.directTotal)}</div>
                    <div className="text-[10px] font-bold text-emerald-300">
                      Huésped ahorra {sym}{q.guestSavings} ({q.guestSavingsPct}%)
                    </div>
                  </div>
                </div>
                <div className="text-[10px] text-amber-200 pt-1 border-t border-white/10 flex items-center gap-1">
                  <BadgePercent className="w-3 h-3" /> Comisión OTA ahorrada por tu hotel: <strong>{sym}{q.otaCommissionSaved}</strong>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Rooms Grid */}
      <div className="space-y-3">
        <h2 className="text-base font-extrabold text-slate-900">Categorías de Habitación ({rooms.length})</h2>
        {rooms.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2 text-sm text-slate-500">
            <BedDouble className="w-8 h-8 mx-auto text-slate-300" />
            <div className="font-bold text-slate-700">Aún no has registrado habitaciones en este hotel.</div>
            <p className="text-xs">Haz clic en <strong>«Cargar 3 habitaciones ejemplo»</strong> o crea tu primera categoría arriba.</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
            {rooms.map((r) => {
              let amenities: string[] = [];
              try {
                amenities = JSON.parse(r.amenitiesJson || "[]");
              } catch {
                amenities = [];
              }
              return (
                <div key={r.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs flex flex-col">
                  <div className="relative h-40 bg-slate-900">
                    {r.imageUrl ? (
                      <img
                        src={r.imageUrl}
                        alt={r.name}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-500">
                        <BedDouble className="w-10 h-10" />
                      </div>
                    )}
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-slate-950/80 text-[#C8B595] text-[10px] font-extrabold">
                      {r.totalUnits} unidades
                    </span>
                    <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditRoomModal(r)}
                        className="p-1.5 rounded-lg bg-slate-950/75 text-cyan-300 hover:bg-indigo-600 hover:text-white"
                        title="Editar habitación y foto"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!confirm(`¿Eliminar "${r.name}"?`)) return;
                          await fetch(`/api/hotel/rooms?roomId=${encodeURIComponent(r.id)}`, { method: "DELETE" });
                          loadData();
                        }}
                        className="p-1.5 rounded-lg bg-slate-950/75 text-rose-300 hover:bg-rose-600 hover:text-white"
                        title="Eliminar habitación"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-extrabold text-slate-900 text-sm">{r.name}</div>
                          <div className="text-[11px] text-slate-500">{r.subtitle || r.viewType}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-lg font-black text-indigo-700">{sym}{r.baseRate}</div>
                          <div className="text-[10px] text-slate-500 font-semibold">≈ {altAmount(r.baseRate)}</div>
                          <div className="text-[10px] text-slate-400">{currency}/noche</div>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2 text-[11px] text-slate-600 mt-2.5">
                        <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold">{r.beds}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold">{r.sizeSqm} m²</span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 font-semibold">
                          <Users className="w-3 h-3" /> {r.maxAdults}A + {r.maxChildren}N
                        </span>
                      </div>
                    </div>
                    {amenities.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-2 border-t border-slate-100">
                        {amenities.slice(0, 4).map((am) => (
                          <span key={am} className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold">
                            {am}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Seasons + Embed Code + Hotel Profile */}
      <div className="grid lg:grid-cols-12 gap-5">
        {/* Seasons & Embed Code */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <CalendarRange className="w-4 h-4 text-indigo-600" /> Temporadas y Multiplicadores ({seasons.length})
            </h2>
            <div className="space-y-2">
              {seasons.map((s) => (
                <div key={s.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold text-slate-900">{s.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {s.startDate} → {s.endDate} · Mín. {s.minNights} noches
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-full font-extrabold text-[11px] ${s.multiplier >= 1 ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-800"}`}>
                      ×{s.multiplier}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/hotel/rooms?seasonId=${encodeURIComponent(s.id)}`, { method: "DELETE" });
                        loadData();
                      }}
                      className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {seasons.length === 0 && (
                <p className="text-xs text-slate-400">Sin temporadas especiales (se aplica tarifa base 1.0× todo el año).</p>
              )}
            </div>
          </div>

          <div className="bg-slate-950 text-white rounded-2xl border border-[#C8B595]/30 p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#C8B595]">
              <Code2 className="w-4 h-4" /> Instalar Webchat Ember AI 24/7 en tu Sitio Web
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Pega esta línea antes de <code>&lt;/body&gt;</code> en WordPress, Wix o tu sitio web. Los viajeros cotizan y reservan directo y todo entra a tu Bandeja y Reservas.
            </p>
            <pre className="p-3 rounded-xl bg-black/50 border border-white/10 text-[11px] text-cyan-300 overflow-x-auto">
              {embedCode}
            </pre>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(embedCode);
                setCopiedEmbed(true);
                setTimeout(() => setCopiedEmbed(false), 2500);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-400 text-slate-950 font-extrabold text-xs hover:bg-cyan-300"
            >
              {copiedEmbed ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedEmbed ? "¡Código copiado!" : "Copiar código <script>"}
            </button>
          </div>
        </div>

        {/* Editable Hotel Profile */}
        {profile && (
          <form onSubmit={handleSaveProfile} className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900">Perfil Público del Hotel y Políticas Directas</h2>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#140A33] hover:bg-indigo-950 text-white font-bold"
              >
                <Save className="w-3.5 h-3.5" /> Guardar Perfil
              </button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <label className="font-bold text-slate-600">Moneda del Hotel</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-bold"
                >
                  <option value="USD">USD ($) — Dólares</option>
                  <option value="CRC">CRC (₡) — Colones</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600">Tipo de cambio (₡ / $1 USD)</label>
                <input
                  type="number"
                  min={1}
                  step="0.5"
                  value={exchangeRate}
                  onChange={(e) => {
                    const val = Math.max(1, Number(e.target.value) || 515);
                    setExchangeRate(val);
                    try {
                      localStorage.setItem("stay_exchange_rate", String(val));
                    } catch {
                      // ignore
                    }
                  }}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-bold"
                />
              </div>
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="font-bold text-slate-600">Destino / Ciudad</label>
                <input
                  value={profile.city}
                  onChange={(e) => setProfile({ ...profile, city: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">País</label>
                <input
                  value={profile.country}
                  onChange={(e) => setProfile({ ...profile, country: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Estrellas (1-5)</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={profile.stars}
                  onChange={(e) => setProfile({ ...profile, stars: Number(e.target.value) })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">% Comisión OTA (ej. 18)</label>
                <input
                  type="number"
                  value={profile.otaCommissionPct}
                  onChange={(e) => setProfile({ ...profile, otaCommissionPct: Number(e.target.value) })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Hora Check-in</label>
                <input
                  value={profile.checkInTime}
                  onChange={(e) => setProfile({ ...profile, checkInTime: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Hora Check-out</label>
                <input
                  value={profile.checkOutTime}
                  onChange={(e) => setProfile({ ...profile, checkOutTime: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
            </div>
            <div>
              <label className="font-bold text-slate-600">Beneficios por Reserva Directa (destacados por Ember AI)</label>
              <input
                value={profile.directBenefits}
                onChange={(e) => setProfile({ ...profile, directBenefits: e.target.value })}
                className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="font-bold text-slate-600">Mensaje de Bienvenida del Webchat Ember AI</label>
              <textarea
                rows={2}
                value={profile.botWelcomeMessage}
                onChange={(e) => setProfile({ ...profile, botWelcomeMessage: e.target.value })}
                className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="font-bold text-slate-600">SINPE Móvil (depósitos)</label>
                <input
                  value={profile.sinpePhone}
                  onChange={(e) => setProfile({ ...profile, sinpePhone: e.target.value })}
                  placeholder="8888-8888"
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Titular SINPE</label>
                <input
                  value={profile.sinpeHolder}
                  onChange={(e) => setProfile({ ...profile, sinpeHolder: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Cuenta IBAN</label>
                <input
                  value={profile.bankIban}
                  onChange={(e) => setProfile({ ...profile, bankIban: e.target.value })}
                  placeholder="CR..."
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Modal: New / Edit Room with direct Photo Upload */}
      {showRoomModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={handleSaveRoom} className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-3 text-xs shadow-2xl my-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-slate-900">
                {editingRoomId ? "Editar Habitación y Tarifa" : "Nueva Categoría de Habitación"}
              </h3>
              <button type="button" onClick={() => setShowRoomModal(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="grid sm:grid-cols-2 gap-2.5">
              <input required placeholder="Nombre (ej. Master Suite Vista Mar) *" value={roomForm.name} onChange={(e) => setRoomForm({ ...roomForm, name: e.target.value })} className="sm:col-span-2 px-3 py-2 border border-slate-200 rounded-xl" />
              <input placeholder="Subtítulo corto (ej. Ideal para familias)" value={roomForm.subtitle} onChange={(e) => setRoomForm({ ...roomForm, subtitle: e.target.value })} className="sm:col-span-2 px-3 py-2 border border-slate-200 rounded-xl" />
              <div>
                <label className="font-bold text-slate-500">Tarifa base / noche ({currency})</label>
                <input type="number" required value={roomForm.baseRate} onChange={(e) => setRoomForm({ ...roomForm, baseRate: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label className="font-bold text-slate-500">Unidades totales</label>
                <input type="number" min={1} value={roomForm.totalUnits} onChange={(e) => setRoomForm({ ...roomForm, totalUnits: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label className="font-bold text-slate-500">Camas</label>
                <input value={roomForm.beds} onChange={(e) => setRoomForm({ ...roomForm, beds: e.target.value })} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label className="font-bold text-slate-500">Tamaño (m²)</label>
                <input type="number" value={roomForm.sizeSqm} onChange={(e) => setRoomForm({ ...roomForm, sizeSqm: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label className="font-bold text-slate-500">Máx. Adultos</label>
                <input type="number" min={1} value={roomForm.maxAdults} onChange={(e) => setRoomForm({ ...roomForm, maxAdults: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label className="font-bold text-slate-500">Máx. Niños</label>
                <input type="number" min={0} value={roomForm.maxChildren} onChange={(e) => setRoomForm({ ...roomForm, maxChildren: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <input placeholder="Amenidades (separadas por coma)" value={roomForm.amenities} onChange={(e) => setRoomForm({ ...roomForm, amenities: e.target.value })} className="sm:col-span-2 px-3 py-2 border border-slate-200 rounded-xl" />

              {/* Direct Photo Upload from PC / Phone */}
              <div className="sm:col-span-2 p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-700">Foto de la habitación</span>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingPhoto ? "Optimizando..." : "Subir foto (PC / celular)"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleRoomPhotoUpload(file);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
                {roomForm.imageUrl && (
                  <img
                    src={roomForm.imageUrl}
                    alt="Vista previa"
                    className="w-full h-28 object-cover rounded-xl border border-slate-200"
                  />
                )}
                <input
                  placeholder="O pega una URL de foto externa (opcional)"
                  value={roomForm.imageUrl.startsWith("data:") ? "" : roomForm.imageUrl}
                  onChange={(e) => setRoomForm({ ...roomForm, imageUrl: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-xl bg-white text-[11px]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowRoomModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600">Cancelar</button>
              <button type="submit" disabled={uploadingPhoto} className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold disabled:opacity-50">
                {editingRoomId ? "Guardar Cambios" : "Guardar Habitación"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: New Season */}
      {showSeasonModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleCreateSeason} className="bg-white rounded-3xl max-w-md w-full p-6 space-y-3 text-xs shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-slate-900">Nueva Temporada Tarifaria</h3>
              <button type="button" onClick={() => setShowSeasonModal(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <input required placeholder="Nombre (ej. Semana Santa / Temporada Alta)" value={seasonForm.name} onChange={(e) => setSeasonForm({ ...seasonForm, name: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="font-bold text-slate-500">Inicio</label>
                <input type="date" required value={seasonForm.startDate} onChange={(e) => setSeasonForm({ ...seasonForm, startDate: e.target.value })} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label className="font-bold text-slate-500">Fin</label>
                <input type="date" required value={seasonForm.endDate} onChange={(e) => setSeasonForm({ ...seasonForm, endDate: e.target.value })} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label className="font-bold text-slate-500">Multiplicador (ej. 1.35 o 0.85)</label>
                <input type="number" step="0.05" required value={seasonForm.multiplier} onChange={(e) => setSeasonForm({ ...seasonForm, multiplier: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label className="font-bold text-slate-500">Mínimo noches</label>
                <input type="number" min={1} value={seasonForm.minNights} onChange={(e) => setSeasonForm({ ...seasonForm, minNights: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowSeasonModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600">Cancelar</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold">Guardar Temporada</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
