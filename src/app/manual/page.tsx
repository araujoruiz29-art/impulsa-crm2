"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Printer,
  BookOpenCheck,
  CheckCircle2,
  Sparkles,
  ArrowUp,
  Plug,
  ExternalLink,
  AlertTriangle,
  Wrench,
  BedDouble,
  BadgePercent,
  CalendarCheck2,
  CalendarDays,
  Globe,
  Inbox,
  Bot,
  ArrowRight,
} from "lucide-react";
import { DAILY_ROUTINE, MANUAL_SECTIONS } from "@/lib/manual-content";
import {
  CONNECTION_GUIDES,
  QUICK_PORTAL_LINKS,
  TROUBLESHOOTING_ROWS,
} from "@/lib/connections-manual-content";
import { StaySuiteLogo } from "@/components/StaySuiteLogo";

const HOTEL_SERVICES = [
  {
    icon: Bot,
    title: "Agente de Reservas Ember AI 24/7",
    desc: "Atiende huéspedes 24/7 en Español, Inglés, Portugués y Francés, consulta tarifas reales sin inventar precios y cierra reservas directas al instante.",
    href: "/stay/habitaciones",
    color: "from-indigo-600 to-violet-600",
  },
  {
    icon: BadgePercent,
    title: "Habitaciones, Temporadas y Comparador OTA",
    desc: "Administra categorías, unidades disponibles, multiplicadores por temporada (alta/verde) y muestra el ahorro directo frente a Booking.com y Expedia.",
    href: "/stay/habitaciones",
    color: "from-emerald-500 to-teal-600",
  },
  {
    icon: CalendarCheck2,
    title: "Reservas Directas, Vouchers y SINPE",
    desc: "Genera códigos de reserva automáticos, envía vouchers por correo o WhatsApp en 1 clic y controla depósitos SINPE y ahorro acumulado en comisiones OTA.",
    href: "/stay/reservas",
    color: "from-cyan-500 to-blue-600",
  },
  {
    icon: CalendarDays,
    title: "Calendario de Ocupación & Enlace iCal (.ics)",
    desc: "Grilla visual de disponibilidad de 14 días por habitación y exportación iCal (.ics) para sincronizar con Booking, Airbnb y Expedia evitando overbooking.",
    href: "/stay/calendario",
    color: "from-violet-600 to-fuchsia-600",
  },
  {
    icon: Globe,
    title: "Micro-sitio Público + Webchat Embebible en 1 línea",
    desc: "Cada hotel recibe su página pública de reservas directas (/hotel/[id]) y un código <script> para pegar la burbuja de Ember AI en WordPress, Wix o web propia.",
    href: "/stay/habitaciones",
    color: "from-amber-500 to-orange-600",
  },
  {
    icon: Inbox,
    title: "Bandeja Omnicanal, CRM Kanban y Respaldos Nube",
    desc: "Centraliza Webchat, WhatsApp, Instagram, Messenger y Correo con Alertas de Recepción, AI Data Hub, Campañas WhatsApp y Respaldos Automáticos en PostgreSQL.",
    href: "/bandeja",
    color: "from-rose-500 to-pink-600",
  },
  {
    icon: CheckCircle2,
    title: "Complemento Opcional: Facturación Electrónica CR 4.4",
    desc: "Si tu hotel tiene activo el módulo 🧾 FE CR 4.4 en /admin, puedes emitir Facturas, Tiquetes y Notas de Crédito firmados con .p12 directo ante Hacienda.",
    href: "/facturacion",
    color: "from-sky-600 to-indigo-700",
  },
];

const HOTEL_SETUP_STEPS = [
  {
    num: "01",
    title: "Cargar Habitaciones, Cantidad de Unidades, Precios y Amenidades",
    where: "Habitaciones y Tarifas (/stay/habitaciones)",
    href: "/stay/habitaciones",
    steps: [
      "Haz clic en «+ Nueva Habitación» (o usa «Cargar 3 habitaciones ejemplo» para empezar más rápido).",
      "Indica el nombre de la categoría (ej. Deluxe, Junior Suite, Bungalow), tarifa base por noche, cantidad total de unidades (ej. 10), camas, m², máximo de adultos/niños, amenidades y foto.",
      "El número de unidades totales alimenta automáticamente el Calendario de Ocupación de 14 días.",
    ],
  },
  {
    num: "02",
    title: "Configurar Temporadas y Probar el Simulador vs Booking / Expedia",
    where: "Habitaciones y Tarifas (/stay/habitaciones)",
    href: "/stay/habitaciones",
    steps: [
      "Haz clic en «+ Temporada» para crear Temporada Alta, Navidad, Semana Santa o Temporada Verde.",
      "Define fechas de inicio/fin y el multiplicador (ej. 1.35 aumenta +35%; 0.85 aplica 15% de descuento directo).",
      "Usa el Simulador en Vivo arriba para verificar los precios finales con IVA y el ahorro exacto que verá el huésped.",
    ],
  },
  {
    num: "03",
    title: "Completar el Perfil Público del Hotel, Beneficios Directos y SINPE",
    where: "Habitaciones y Tarifas → Perfil Público",
    href: "/stay/habitaciones",
    steps: [
      "Completa ciudad, país, estrellas, % de comisión OTA (ej. 18%), hora de check-in y check-out.",
      "Escribe los Beneficios por Reserva Directa (ej. Desayuno buffet incluido • Early check-in gratis • Cancelación flexible 48h).",
      "Agrega tu SINPE Móvil, titular e IBAN para que salgan automáticamente en los vouchers enviados al huésped.",
    ],
  },
  {
    num: "04",
    title: "Alimentar el Cerebro del Hotel (AI Data Hub)",
    where: "AI Data Hub (/conocimiento)",
    href: "/conocimiento",
    steps: [
      "Carga textos o PDFs con políticas de mascotas (pet friendly), traslados desde aeropuerto SJO/LIR, horarios de restaurante/spa, tours, bodas y cancelaciones.",
      "Ember AI consulta estos documentos automáticamente antes de responder al viajero en su propio idioma.",
    ],
  },
  {
    num: "05",
    title: "Instalar el Webchat en tu Sitio Web y Conectar iCal (.ics)",
    where: "Habitaciones y Tarifas + Calendario & iCal",
    href: "/stay/calendario",
    steps: [
      "Copia el código <script> de 1 línea desde Habitaciones y Tarifas y pégalo antes de </body> en WordPress, Wix o tu web.",
      "También puedes compartir directamente el enlace «Sitio Web del Hotel» desde la parte inferior del menú oscuro.",
      "En Calendario & iCal copia tu URL .ics y pégala en Booking.com / Airbnb para mantener sincronizadas tus reservas directas.",
    ],
  },
  {
    num: "06",
    title: "Operación Diaria de Recepción y Reservas",
    where: "Dashboard ROI · Bandeja · Reservas & Vouchers",
    href: "/stay/reservas",
    steps: [
      "Cada cotización o reserva del Webchat aparece al instante en Bandeja Omnicanal, CRM Reservas (Kanban), Alertas de Recepción y Reservas & Vouchers.",
      "Desde Reservas & Vouchers puedes confirmar, marcar como Pagada, enviar el Voucher por correo o escribir al huésped por WhatsApp en 1 clic.",
    ],
  },
];

export default function ManualPage() {
  const [activeDoc, setActiveDoc] = useState<"uso" | "conexiones">("uso");
  const [isHotelMode, setIsHotelMode] = useState(false);
  const [hotelName, setHotelName] = useState("StaySuite Hotel");
  const [workspaceId, setWorkspaceId] = useState("default");

  useEffect(() => {
    fetch("/api/workspaces")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.workspaces) return;
        const activeId = d.activeWorkspaceId || "default";
        setWorkspaceId(activeId);
        const ws = d.workspaces.find((w: { id: string }) => w.id === activeId) || d.workspaces[0];
        if (ws) {
          setHotelName(ws.brandName || "StaySuite Hotel");
          if (Array.isArray(ws.enabledModules) && ws.enabledModules.includes("hotel_mode")) {
            setIsHotelMode(true);
          }
        }
      })
      .catch(() => {});
  }, []);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Screen-only toolbar + switcher */}
      <div className="no-print bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className={`p-2.5 rounded-xl shrink-0 ${isHotelMode ? "bg-slate-950 text-[#C8B595]" : "bg-indigo-50 text-[#22115d]"}`}>
              {activeDoc === "uso" ? (
                isHotelMode ? <BedDouble className="w-6 h-6" /> : <BookOpenCheck className="w-6 h-6" />
              ) : (
                <Plug className="w-6 h-6" />
              )}
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {activeDoc === "uso"
                  ? isHotelMode
                    ? "Guía del Hotel & Servicios · STAY SUITE CRM-AI"
                    : "Manual de Uso · impulsa CRM"
                  : "Manual Interno de Conexiones · Meta, WhatsApp, IG, Messenger, Correos e IA"}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeDoc === "uso"
                  ? isHotelMode
                    ? "Servicios incluidos en StaySuite y guía paso a paso para cargar habitaciones, tarifas, temporadas, iCal y Webchat IA."
                    : "Guía completa ventana por ventana y botón por botón para el equipo comercial."
                  : "Guía técnica paso a paso con todos los enlaces oficiales para conectar cualquier empresa."}
              </p>
            </div>
          </div>
          <button
            onClick={handlePrint}
            className="btn-brand inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold rounded-xl shadow-sm shrink-0 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Imprimir / Guardar PDF
          </button>
        </div>

        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setActiveDoc("uso")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeDoc === "uso"
                ? isHotelMode
                  ? "bg-slate-950 text-[#FFF6ED] shadow-xs"
                  : "bg-[#22115d] text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <BookOpenCheck className="w-4 h-4" />
            {isHotelMode ? "1. Guía del Hotel y Servicios StaySuite" : "1. Manual de Uso (Ventanas y Botones)"}
          </button>
          <button
            type="button"
            onClick={() => setActiveDoc("conexiones")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeDoc === "conexiones"
                ? "bg-[#0070C0] text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <Plug className="w-4 h-4" />
            2. Manual Interno de Conexiones (Meta, WhatsApp, IG, Messenger, Correos e IA)
          </button>
        </div>
      </div>

      {/* ================= TAB 1A: HOTEL MODE MANUAL & SERVICES (STAYSUITE) ================= */}
      {activeDoc === "uso" && isHotelMode && (
        <div className="space-y-6">
          {/* Dark Luxury Hero Banner */}
          <div className="rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white p-6 md:p-8 shadow-lg space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <StaySuiteLogo size="md" variant="light" />
              <div className="flex flex-wrap gap-2 text-xs">
                <a
                  href={`/hotel/${encodeURIComponent(workspaceId)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 font-bold"
                >
                  <Globe className="w-4 h-4" /> Ver Sitio Web del Hotel
                </a>
                <a
                  href={`/hotel-widget/${encodeURIComponent(workspaceId)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-extrabold"
                >
                  <Sparkles className="w-4 h-4" /> Probar Webchat Ember AI
                </a>
              </div>
            </div>
            <div>
              <h2 className="text-2xl md:text-3xl font-black tracking-tight">
                Ecosistema Hotelero StaySuite · {hotelName}
              </h2>
              <p className="text-sm text-indigo-100/85 mt-1 max-w-3xl leading-relaxed">
                Todo lo que incluye tu plataforma de reservas directas sin comisiones OTA (0% frente al 18% de Booking/Expedia) y el paso a paso para alimentarla y operarla en menos de 10 minutos.
              </p>
            </div>
          </div>

          {/* 6 Core StaySuite Services */}
          <div className="space-y-3">
            <h2 className="text-base font-extrabold text-slate-900">
              Servicios Incluidos en StaySuite CRM-AI
            </h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {HOTEL_SERVICES.map((srv) => {
                const Icon = srv.icon;
                return (
                  <Link
                    key={srv.title}
                    href={srv.href}
                    className="group bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-indigo-300 hover:shadow-md transition flex flex-col justify-between"
                  >
                    <div>
                      <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${srv.color} text-white flex items-center justify-center mb-3.5`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <h3 className="font-extrabold text-slate-900 text-sm group-hover:text-indigo-700 transition">
                        {srv.title}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{srv.desc}</p>
                    </div>
                    <div className="mt-4 inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600">
                      Ir al módulo <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Step-by-step Hotel Onboarding Guide */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-xs">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600">
                Guía de Puesta en Marcha
              </span>
              <h2 className="text-lg font-extrabold text-slate-900 mt-0.5">
                Cómo alimentar y operar tu Hotel paso a paso
              </h2>
            </div>

            <div className="space-y-4">
              {HOTEL_SETUP_STEPS.map((st) => (
                <div key={st.num} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-slate-950 text-[#C8B595] font-black text-xs flex items-center justify-center shrink-0">
                        {st.num}
                      </span>
                      <div>
                        <h3 className="font-extrabold text-slate-900 text-sm">{st.title}</h3>
                        <div className="text-[11px] text-indigo-700 font-semibold">{st.where}</div>
                      </div>
                    </div>
                    <Link
                      href={st.href}
                      className="no-print inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-indigo-50 text-xs font-bold text-indigo-700"
                    >
                      Abrir <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                  <ul className="space-y-1.5 pl-9 text-xs text-slate-700">
                    {st.steps.map((line) => (
                      <li key={line} className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 1B: STANDARD USER MANUAL (NON-HOTEL) ================= */}
      {activeDoc === "uso" && !isHotelMode && (
        <>
          <div className="no-print bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2.5">
              Índice rápido de ventanas ({MANUAL_SECTIONS.length} secciones)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {MANUAL_SECTIONS.map((s) => (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-indigo-50 border border-slate-200 text-xs font-medium text-slate-700 hover:text-[#22115d] transition"
                >
                  <span className="font-bold text-[#0070C0] mr-1">{s.number}.</span>
                  {s.title.split("(")[0].trim()}
                </a>
              ))}
              <a
                href="#rutina-diaria"
                className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-semibold text-emerald-800 transition"
              >
                ★ Rutina Diaria del Vendedor
              </a>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 print:border-0 print:rounded-none shadow-xs print:shadow-none p-6 md:p-10 print:p-0 space-y-8">
            <div className="border-b-2 border-[#22115d] pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src="/brand/impulsa-symbol.svg"
                  alt="impulsa CRM"
                  className="w-14 h-14 object-contain shrink-0"
                />
                <div>
                  <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#0070C0]">
                    Manual Operativo de Usuario
                  </div>
                  <h1 className="text-2xl md:text-3xl font-extrabold text-[#22115d] leading-tight">
                    impulsa CRM · Plataforma Multiempresa
                  </h1>
                  <p className="text-xs text-slate-500 mt-1">
                    Guía completa de operación: ventas, proformas PDF, bandeja omnicanal, catálogo y Agente IA
                  </p>
                </div>
              </div>
              <div className="text-xs bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1 shrink-0">
                <div>
                  <span className="font-bold text-slate-700">Acceso Web 24/7:</span>{" "}
                  <span className="text-[#0070C0] font-semibold">impulsa-crm2.vercel.app</span>
                </div>
                <div>
                  <span className="font-bold text-slate-700">Registro nueva empresa:</span>{" "}
                  impulsa-crm2.vercel.app/login?mode=register
                </div>
                <div>
                  <span className="font-bold text-slate-700">Webhook Meta 24/7:</span>{" "}
                  /api/webhooks/meta
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs print-break-inside-avoid">
              <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-100">
                <div className="font-bold text-[#22115d] mb-1">TU ESPACIO (Operación diaria)</div>
                <p className="text-slate-600 leading-relaxed">
                  02. Resumen · 03. Conversaciones · 04. Avisos al Vendedor · 05. Ventas Kanban · 06. Contactos · 07. Agenda y Reportes
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-100">
                <div className="font-bold text-[#0070C0] mb-1">CATÁLOGO Y PROFORMAS</div>
                <p className="text-slate-600 leading-relaxed">
                  08. Cotizaciones PDF (₡/$ · IVA 13% Incluido / Desglosado / Exonerado) · 09. Catálogo e Inventario
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-purple-50/70 border border-purple-100">
                <div className="font-bold text-purple-900 mb-1">IA Y SISTEMA</div>
                <p className="text-slate-600 leading-relaxed">
                  10. Conocimiento y Docs · 11. Agente IA y Reglas · 11B. Campañas y Ciclo 1-7-90 · 12. Conexiones, Empresa y Respaldos
                </p>
              </div>
            </div>

            <div className="space-y-7">
              {MANUAL_SECTIONS.map((sec) => (
                <section
                  key={sec.id}
                  id={sec.id}
                  className="print-break-inside-avoid border border-slate-200 rounded-2xl overflow-hidden"
                >
                  <div className="bg-slate-50 border-b border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#22115d] text-white text-xs font-extrabold shrink-0">
                        {sec.number}
                      </span>
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {sec.group}
                        </div>
                        <h2 className="text-base font-extrabold text-slate-900 leading-snug">
                          {sec.title}
                        </h2>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono bg-white border border-slate-200 px-2.5 py-1 rounded-lg text-slate-600">
                      {sec.route}
                    </span>
                  </div>

                  <div className="p-5 space-y-3.5">
                    <p className="text-xs md:text-sm text-slate-700 leading-relaxed">{sec.summary}</p>

                    {sec.tip && (
                      <div className="flex items-start gap-2 p-3 rounded-xl bg-sky-50/80 border border-sky-200 text-xs text-sky-950">
                        <Sparkles className="w-4 h-4 text-[#0070C0] shrink-0 mt-0.5" />
                        <div>
                          <strong>Consejo práctico:</strong> {sec.tip}
                        </div>
                      </div>
                    )}

                    <div className="overflow-x-auto">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-100/80 text-left text-[11px] uppercase tracking-wide text-slate-600">
                            <th className="py-2 px-3 border border-slate-200 w-[28%]">Botón / Control</th>
                            <th className="py-2 px-3 border border-slate-200 w-[22%]">Ubicación</th>
                            <th className="py-2 px-3 border border-slate-200">Para qué funciona</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sec.buttons.map((b, idx) => (
                            <tr key={idx} className={idx % 2 === 0 ? "bg-white" : "bg-slate-50/50"}>
                              <td className="py-2 px-3 border border-slate-200 font-bold text-[#22115d] align-top">
                                {b.control}
                              </td>
                              <td className="py-2 px-3 border border-slate-200 text-slate-500 align-top">
                                {b.location}
                              </td>
                              <td className="py-2 px-3 border border-slate-200 text-slate-700 leading-relaxed align-top">
                                {b.purpose}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              ))}
            </div>

            <section
              id="rutina-diaria"
              className="print-break-inside-avoid rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 p-5 space-y-4"
            >
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                <div>
                  <h2 className="text-base font-extrabold text-emerald-950">
                    13. Rutina Diaria Recomendada para el Equipo de Ventas
                  </h2>
                  <p className="text-xs text-emerald-900/80">
                    Resumen rápido de 5 pasos para trabajar de forma ordenada todos los días.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {DAILY_ROUTINE.map((item, i) => (
                  <div
                    key={i}
                    className="bg-white rounded-xl border border-emerald-200/80 p-3.5 space-y-1"
                  >
                    <div className="text-xs font-extrabold text-emerald-900">{item.step}</div>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.detail}</p>
                  </div>
                ))}
              </div>
            </section>

            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
              <span>Manual de Uso Oficial · impulsa CRM</span>
              <span>https://impulsa-crm2.vercel.app/manual</span>
            </div>
          </div>
        </>
      )}

      {/* ================= TAB 2: INTERNAL CONNECTIONS MANUAL ================= */}
      {activeDoc === "conexiones" && (
        <>
          <div className="no-print bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2.5">
              Saltar a conexión específica
            </div>
            <div className="flex flex-wrap gap-1.5">
              <a
                href="#directorio-links"
                className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-xs font-bold text-[#22115d]"
              >
                🔗 Directorio de Enlaces
              </a>
              {CONNECTION_GUIDES.map((g) => (
                <a
                  key={g.id}
                  href={`#conn-${g.id}`}
                  className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-sky-50 border border-slate-200 text-xs font-medium text-slate-700 hover:text-[#0070C0]"
                >
                  <span className="font-bold text-[#0070C0] mr-1">{g.number}.</span>
                  {g.title.split("(")[0].trim()}
                </a>
              ))}
              <a
                href="#troubleshooting"
                className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900"
              >
                🛠️ Solución de Errores
              </a>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 print:border-0 print:rounded-none shadow-xs print:shadow-none p-6 md:p-10 print:p-0 space-y-8">
            {/* Printable Header */}
            <div className="border-b-2 border-[#0070C0] pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src="/brand/impulsa-symbol.svg"
                  alt="impulsa CRM"
                  className="w-14 h-14 object-contain shrink-0"
                />
                <div>
                  <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#0070C0]">
                    Manual Técnico Interno · Integraciones
                  </div>
                  <h1 className="text-2xl md:text-3xl font-extrabold text-[#22115d] leading-tight">
                    Guía de Conexiones · impulsa CRM
                  </h1>
                  <p className="text-xs text-slate-500 mt-1">
                    Paso a paso y enlaces oficiales para conectar WhatsApp Cloud API, Messenger, Instagram, Lead Ads, Correos SMTP/IMAP y Gemini IA
                  </p>
                </div>
              </div>
              <div className="text-xs bg-sky-50 border border-sky-200 rounded-xl p-3 space-y-1 shrink-0">
                <div className="font-bold text-[#0070C0]">URL del Webhook Universal (24/7):</div>
                <div className="font-mono text-[11px] font-bold text-slate-900 break-all">
                  https://impulsa-crm2.vercel.app/api/webhooks/meta
                </div>
                <div className="text-[11px] text-slate-600">
                  Enruta automáticamente cada empresa por Phone Number ID / Page ID.
                </div>
              </div>
            </div>

            {/* Direct Links Directory */}
            <section id="directorio-links" className="print-break-inside-avoid space-y-3">
              <h2 className="text-base font-extrabold text-[#22115d]">
                Directorio Oficial de Enlaces Directos
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-left text-[11px] uppercase tracking-wide text-slate-600">
                      <th className="py-2 px-3 border border-slate-200 w-[30%]">Portal / Herramienta</th>
                      <th className="py-2 px-3 border border-slate-200 w-[38%]">Enlace directo</th>
                      <th className="py-2 px-3 border border-slate-200">Para qué se usa</th>
                    </tr>
                  </thead>
                  <tbody>
                    {QUICK_PORTAL_LINKS.map((item, idx) => (
                      <tr key={idx} className={idx % 2 === 0 ? "bg-white" : "bg-slate-50/50"}>
                        <td className="py-2 px-3 border border-slate-200 font-bold text-slate-900">
                          {item.label}
                        </td>
                        <td className="py-2 px-3 border border-slate-200">
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#0070C0] hover:underline font-mono text-[11px] inline-flex items-center gap-1 break-all"
                          >
                            {item.url}
                            <ExternalLink className="w-3 h-3 shrink-0 no-print" />
                          </a>
                        </td>
                        <td className="py-2 px-3 border border-slate-200 text-slate-600">
                          {item.note}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Step-by-step guides for all 5 integrations */}
            <div className="space-y-8">
              {CONNECTION_GUIDES.map((guide) => (
                <section
                  key={guide.id}
                  id={`conn-${guide.id}`}
                  className="border border-slate-200 rounded-2xl overflow-hidden"
                >
                  <div className="bg-slate-50 border-b border-slate-200 px-5 py-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#0070C0] text-white text-xs font-extrabold shrink-0">
                        {guide.number}
                      </span>
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#0070C0]">
                          {guide.badge}
                        </div>
                        <h2 className="text-base font-extrabold text-slate-900">{guide.title}</h2>
                        <p className="text-xs text-slate-500 mt-0.5">{guide.subtitle}</p>
                      </div>
                    </div>
                  </div>

                  <div className="p-5 space-y-5">
                    {/* Prerequisites */}
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5 print-break-inside-avoid">
                      <div className="font-bold text-slate-800 uppercase tracking-wide text-[10px]">
                        Requisitos previos
                      </div>
                      <ul className="list-disc pl-5 space-y-1 text-slate-700">
                        {guide.prerequisites.map((req, idx) => (
                          <li key={idx}>{req}</li>
                        ))}
                      </ul>
                    </div>

                    {/* Numbered Steps */}
                    <div className="space-y-3">
                      {guide.steps.map((st, idx) => (
                        <div
                          key={idx}
                          className="print-break-inside-avoid p-4 rounded-xl border border-slate-200 bg-white space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="font-bold text-sm text-[#22115d]">
                              Paso {idx + 1}. {st.title}
                            </div>
                            {st.link && (
                              <a
                                href={st.link.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-[11px] font-bold text-[#0070C0] hover:bg-sky-100"
                              >
                                {st.link.label}
                                <ExternalLink className="w-3 h-3 no-print" />
                              </a>
                            )}
                          </div>
                          {st.link && (
                            <div className="text-[11px] font-mono text-slate-400 break-all">
                              {st.link.url}
                            </div>
                          )}
                          <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700 leading-relaxed">
                            {st.details.map((d, j) => (
                              <li key={j}>{d}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>

                    {/* Fields summary table */}
                    <div className="print-break-inside-avoid space-y-2">
                      <div className="text-xs font-bold text-slate-800">
                        Resumen de campos a llenar en impulsa CRM → Conexiones y empresa
                      </div>
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-100 text-left text-[11px] text-slate-600">
                            <th className="py-2 px-3 border border-slate-200 w-[35%]">Campo en el CRM</th>
                            <th className="py-2 px-3 border border-slate-200">Dónde obtener el valor</th>
                          </tr>
                        </thead>
                        <tbody>
                          {guide.crmFields.map((f, idx) => (
                            <tr key={idx}>
                              <td className="py-2 px-3 border border-slate-200 font-bold text-[#22115d]">
                                {f.field}
                              </td>
                              <td className="py-2 px-3 border border-slate-200 text-slate-700">
                                {f.whereToFind}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {guide.warning && (
                      <div className="print-break-inside-avoid flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <strong>Nota importante:</strong> {guide.warning}
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              ))}
            </div>

            {/* Troubleshooting */}
            <section
              id="troubleshooting"
              className="print-break-inside-avoid border-2 border-amber-200 rounded-2xl p-5 bg-amber-50/40 space-y-3"
            >
              <div className="flex items-center gap-2">
                <Wrench className="w-5 h-5 text-amber-700" />
                <h2 className="text-base font-extrabold text-amber-950">
                  Solución Rápida de Errores Frecuentes
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse bg-white">
                  <thead>
                    <tr className="bg-amber-100/80 text-left text-[11px] uppercase text-amber-950">
                      <th className="py-2 px-3 border border-amber-200 w-[30%]">Mensaje / Problema</th>
                      <th className="py-2 px-3 border border-amber-200 w-[28%]">Causa</th>
                      <th className="py-2 px-3 border border-amber-200">Solución inmediata</th>
                    </tr>
                  </thead>
                  <tbody>
                    {TROUBLESHOOTING_ROWS.map((r, idx) => (
                      <tr key={idx} className={idx % 2 === 0 ? "bg-white" : "bg-amber-50/30"}>
                        <td className="py-2 px-3 border border-amber-200 font-bold text-rose-800 align-top">
                          {r.error}
                        </td>
                        <td className="py-2 px-3 border border-amber-200 text-slate-600 align-top">
                          {r.cause}
                        </td>
                        <td className="py-2 px-3 border border-amber-200 text-slate-800 align-top">
                          {r.fix}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
              <span>Manual Interno de Conexiones · impulsa CRM</span>
              <span>https://impulsa-crm2.vercel.app/manual</span>
            </div>
          </div>
        </>
      )}

      <div className="no-print flex justify-end">
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50"
        >
          <ArrowUp className="w-3.5 h-3.5" /> Subir al inicio
        </button>
      </div>
    </div>
  );
}
