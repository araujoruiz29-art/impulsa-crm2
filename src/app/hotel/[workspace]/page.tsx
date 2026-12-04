import React from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getOrCreateHotelProfile } from "@/lib/hotel-engine";
import { resolveEnabledModules } from "@/lib/plans";
import { HotelWebchatWidget } from "@/components/HotelWebchatWidget";
import { StaySuiteLogo } from "@/components/StaySuiteLogo";
import {
  BadgePercent,
  BedDouble,
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  Phone,
  Star,
  Users,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function PublicHotelMicrositePage({
  params,
}: {
  params: Promise<{ workspace: string }>;
}) {
  const { workspace } = await params;
  const company = await prisma.companySettings.findUnique({ where: { id: workspace } });
  if (!company || !company.active) notFound();

  const enabled = resolveEnabledModules(company.plan, company.enabledModulesJson);
  if (!enabled.includes("hotel_mode")) notFound();

  const [profile, rooms] = await Promise.all([
    getOrCreateHotelProfile(workspace),
    prisma.hotelRoomType.findMany({
      where: { workspaceId: workspace, active: true },
      orderBy: { baseRate: "asc" },
    }),
  ]);

  const currency = company.defaultCurrency || "USD";
  const highlights = (profile.highlights || "")
    .split("•")
    .map((h) => h.trim())
    .filter(Boolean);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-slate-950 text-white border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <StaySuiteLogo size="sm" variant="light" />
            <div className="hidden sm:block pl-3 border-l border-white/15">
              <div className="font-extrabold text-sm">{company.brandName}</div>
              <div className="text-[11px] text-[#C8B595] flex items-center gap-1">
                <MapPin className="w-3 h-3" /> {profile.city}, {profile.country} · {"★".repeat(profile.stars)}
              </div>
            </div>
          </div>
          <a
            href="#reservar-ahora"
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 text-slate-950 font-extrabold text-xs hover:opacity-95"
          >
            Cotizar Tarifa Directa
          </a>
        </div>
      </header>

      {/* Hero + Live Webchat */}
      <section id="reservar-ahora" className="bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white py-12 lg:py-16">
        <div className="max-w-6xl mx-auto px-4 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-[#C8B595]">
              <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
              Reserva Directa Oficial · Mejor Tarifa Garantizada
            </div>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
              {company.brandName}
            </h1>
            <p className="text-sm sm:text-base text-indigo-100/90 leading-relaxed">
              {profile.aboutText ||
                `Descubre la mejor experiencia en ${profile.city}, ${profile.country}. Reserva directamente con nuestro concierge ${profile.botName} AI 24/7 y ahorra hasta ${profile.directDiscountPct}% frente a Booking.com y Expedia.`}
            </p>

            <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-xs space-y-1.5">
              <div className="font-extrabold text-emerald-300 flex items-center gap-1.5">
                <BadgePercent className="w-4 h-4" /> Beneficios exclusivos reservando directo:
              </div>
              <div className="text-emerald-100">{profile.directBenefits}</div>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              {highlights.map((h) => (
                <span key={h} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 text-indigo-100 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyan-300" /> {h}
                </span>
              ))}
            </div>

            <div className="flex flex-wrap gap-4 pt-2 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-cyan-300" /> Check-in {profile.checkInTime} · Check-out {profile.checkOutTime}
              </span>
              {(company.phone || company.whatsapp) && (
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="w-4 h-4 text-cyan-300" /> {company.phone || company.whatsapp}
                </span>
              )}
              {company.email && (
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-cyan-300" /> {company.email}
                </span>
              )}
            </div>
          </div>

          <div className="lg:col-span-6">
            <HotelWebchatWidget workspaceId={workspace} mode="embedded" />
          </div>
        </div>
      </section>

      {/* Rooms Showcase */}
      <section className="max-w-6xl mx-auto px-4 py-14 space-y-6">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-extrabold uppercase tracking-widest text-indigo-600">
            Habitaciones y Suites
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">
            Elige tu estadía con tarifa directa sin comisiones OTA
          </h2>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {rooms.map((r) => (
            <div key={r.id} className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs flex flex-col">
              <div className="h-48 bg-slate-900">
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
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-extrabold text-slate-900 text-base">{r.name}</h3>
                    <div className="text-right shrink-0">
                      <div className="text-lg font-black text-indigo-700">{currency === "CRC" ? "₡" : "$"}{r.baseRate}</div>
                      <div className="text-[10px] text-slate-400">{currency}/noche</div>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{r.subtitle || r.viewType}</p>
                  <div className="flex flex-wrap gap-2 text-[11px] text-slate-600 mt-3">
                    <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold">{r.beds}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold">{r.sizeSqm} m²</span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 font-semibold">
                      <Users className="w-3 h-3" /> {r.maxAdults} adultos
                    </span>
                  </div>
                </div>
                <a
                  href="#reservar-ahora"
                  className="w-full py-2.5 rounded-xl bg-slate-950 hover:bg-indigo-900 text-white text-center text-xs font-extrabold transition"
                >
                  Cotizar con {profile.botName} AI →
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
