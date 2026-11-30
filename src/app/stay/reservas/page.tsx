"use client";

import React, { useEffect, useState } from "react";
import {
  BadgePercent,
  CalendarCheck2,
  CheckCircle2,
  CreditCard,
  Loader2,
  Mail,
  MessageCircle,
  Plus,
  X,
  XCircle,
} from "lucide-react";

interface ReservationRow {
  id: string;
  code: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  roomName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  adults: number;
  children: number;
  directTotal: number;
  otaEstimatedTotal: number;
  guestSavings: number;
  otaCommissionSaved: number;
  status: string;
  channel: string;
  createdBy: string;
  paymentStatus: string;
}

interface RoomOption {
  id: string;
  name: string;
  baseRate: number;
}

export default function StayReservasPage() {
  const [reservations, setReservations] = useState<ReservationRow[]>([]);
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [currency, setCurrency] = useState("USD");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [toast, setToast] = useState("");
  const sym = currency === "CRC" ? "₡" : "$";

  const d1 = new Date();
  d1.setDate(d1.getDate() + 14);
  const d2 = new Date(d1);
  d2.setDate(d2.getDate() + 3);

  const [form, setForm] = useState({
    roomId: "",
    guestName: "",
    guestEmail: "",
    guestPhone: "",
    checkIn: d1.toISOString().slice(0, 10),
    checkOut: d2.toISOString().slice(0, 10),
    adults: 2,
    children: 0,
    channel: "WHATSAPP",
    status: "CONFIRMADA",
    specialRequests: "",
  });

  const loadData = async (filter = statusFilter) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/hotel/reservations?status=${encodeURIComponent(filter)}`);
      if (res.ok) {
        const d = await res.json();
        setReservations(d.reservations || []);
        setRooms(d.rooms || []);
        setCurrency(d.company?.currency || "USD");
        if (!form.roomId && d.rooms?.[0]?.id) {
          setForm((prev) => ({ ...prev, roomId: d.rooms[0].id }));
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(statusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/hotel/reservations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const d = await res.json();
    if (res.ok) {
      setShowModal(false);
      setForm((p) => ({ ...p, guestName: "", guestEmail: "", guestPhone: "", specialRequests: "" }));
      setToast(`✅ Reserva directa ${d.reservation?.code} creada y sincronizada en Kanban.`);
      loadData();
    } else {
      setToast(`❌ ${d.error}`);
    }
  };

  const updateStatus = async (id: string, patch: Record<string, unknown>) => {
    const res = await fetch("/api/hotel/reservations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    const d = await res.json();
    if (res.ok) {
      setToast(d.message || "✅ Reserva actualizada.");
      loadData();
    } else {
      setToast(`❌ ${d.error}`);
    }
  };

  const confirmed = reservations.filter((r) => r.status === "CONFIRMADA");
  const totalConfirmed = confirmed.reduce((s, r) => s + r.directTotal, 0);
  const totalOtaSaved = confirmed.reduce((s, r) => s + r.otaCommissionSaved, 0);
  const totalGuestSaved = confirmed.reduce((s, r) => s + r.guestSavings, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 uppercase tracking-wider">
            <CalendarCheck2 className="w-3.5 h-3.5" /> StaySuite · Reservas Directas & Vouchers
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">
            Reservas & Vouchers Hoteleros
          </h1>
          <p className="text-sm text-slate-500">
            Todas las reservas directas creadas por Ember AI (Webchat) o recepción, con ahorro OTA y envío de voucher.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 hover:opacity-95 text-white text-xs font-extrabold shadow-sm"
        >
          <Plus className="w-4 h-4" /> Nueva Reserva Directa
        </button>
      </div>

      {toast && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
          {toast}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-700 text-white p-5">
          <div className="text-xs text-indigo-100 font-semibold">Ventas Directas Confirmadas</div>
          <div className="text-2xl font-black mt-1.5">
            ${totalConfirmed.toLocaleString("en-US")} <span className="text-xs font-semibold">{currency}</span>
          </div>
          <div className="text-xs text-cyan-200 mt-1">{confirmed.length} reservas confirmadas</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs text-slate-500 font-semibold flex items-center gap-1">
            <BadgePercent className="w-4 h-4 text-emerald-600" /> Comisiones OTA Ahorradas
          </div>
          <div className="text-2xl font-black text-emerald-600 mt-1.5">
            ${totalOtaSaved.toLocaleString("en-US")} <span className="text-xs font-semibold text-slate-400">{currency}</span>
          </div>
          <div className="text-xs text-slate-500 mt-1">Dinero retenido sin intermediarios</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs text-slate-500 font-semibold">Ahorro Entregado a Huéspedes</div>
          <div className="text-2xl font-black text-slate-900 mt-1.5">
            ${totalGuestSaved.toLocaleString("en-US")} <span className="text-xs font-semibold text-slate-400">{currency}</span>
          </div>
          <div className="text-xs text-slate-500 mt-1">Ventaja competitiva frente a Booking/Expedia</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 text-xs">
        {["ALL", "CONFIRMADA", "ENVIADA", "COTIZADA", "CANCELADA"].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3.5 py-1.5 rounded-xl font-bold transition ${
              statusFilter === st
                ? "bg-slate-950 text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {st === "ALL" ? "Todas" : st}
          </button>
        ))}
      </div>

      {/* Reservations Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-10 flex items-center justify-center text-slate-500 gap-2 text-xs">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-600" /> Cargando reservas...
          </div>
        ) : reservations.length === 0 ? (
          <div className="p-10 text-center text-slate-400 text-xs space-y-1">
            <div className="font-bold text-slate-600">No hay reservas en este filtro todavía.</div>
            <div>Crea una nueva reserva arriba o prueba el Webchat Ember AI para verla llegar automáticamente.</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="py-3 px-4">Código / Huésped</th>
                  <th className="py-3 px-4">Habitación y Estadía</th>
                  <th className="py-3 px-4 text-right">Total Directo</th>
                  <th className="py-3 px-4 text-center">Estado / Pago</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reservations.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <div className="font-extrabold text-slate-900">{r.guestName}</div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                        <span className="font-mono font-bold text-indigo-700">{r.code}</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-bold">{r.channel}</span>
                        <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                          {r.createdBy === "AI" ? "Ember AI" : "Recepción"}
                        </span>
                      </div>
                      {(r.guestEmail || r.guestPhone) && (
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {r.guestEmail} {r.guestPhone ? `· ${r.guestPhone}` : ""}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-800">{r.roomName}</div>
                      <div className="text-[11px] text-slate-500">
                        {r.checkIn} → {r.checkOut} ({r.nights} noches · {r.adults}A{r.children ? ` + ${r.children}N` : ""})
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="font-black text-slate-900">{sym}{r.directTotal.toLocaleString("en-US")} {currency}</div>
                      <div className="text-[10px] text-emerald-600 font-bold">Ahorro OTA: {sym}{r.otaCommissionSaved}</div>
                    </td>
                    <td className="py-3.5 px-4 text-center space-y-1">
                      <div>
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                          r.status === "CONFIRMADA" ? "bg-emerald-100 text-emerald-800" : r.status === "CANCELADA" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-800"
                        }`}>
                          {r.status}
                        </span>
                      </div>
                      <div className="text-[10px] font-semibold text-slate-500">{r.paymentStatus}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {r.status !== "CONFIRMADA" && (
                          <button
                            type="button"
                            onClick={() => updateStatus(r.id, { status: "CONFIRMADA" })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-bold"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Confirmar
                          </button>
                        )}
                        {r.paymentStatus !== "PAGADA" && (
                          <button
                            type="button"
                            onClick={() => updateStatus(r.id, { paymentStatus: "PAGADA", amountPaid: r.directTotal })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold"
                          >
                            <CreditCard className="w-3.5 h-3.5" /> Pagada
                          </button>
                        )}
                        {r.guestEmail && (
                          <button
                            type="button"
                            onClick={() => updateStatus(r.id, { action: "email_voucher" })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-bold"
                            title="Enviar voucher por correo"
                          >
                            <Mail className="w-3.5 h-3.5" /> Voucher
                          </button>
                        )}
                        {r.guestPhone && (
                          <a
                            href={`https://wa.me/${r.guestPhone.replace(/\D/g, "")}?text=${encodeURIComponent(
                              `¡Hola ${r.guestName}! Confirmamos tu reserva directa ${r.code} (${r.roomName}, ${r.checkIn} al ${r.checkOut}, Total ${sym}${r.directTotal} ${currency}). ¡Te esperamos!`
                            )}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                          >
                            <MessageCircle className="w-3.5 h-3.5" /> WA
                          </a>
                        )}
                        {r.status !== "CANCELADA" && (
                          <button
                            type="button"
                            onClick={() => updateStatus(r.id, { status: "CANCELADA" })}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                            title="Cancelar"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: New Direct Reservation */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleCreate} className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-3 text-xs shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-slate-900">Nueva Reserva Directa (0% Comisión OTA)</h3>
              <button type="button" onClick={() => setShowModal(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            {rooms.length === 0 ? (
              <div className="p-4 rounded-xl bg-amber-50 text-amber-900 font-semibold">
                Primero crea al menos una categoría en <strong>Habitaciones y Tarifas</strong>.
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-2.5">
                <select required value={form.roomId} onChange={(e) => setForm({ ...form, roomId: e.target.value })} className="sm:col-span-2 px-3 py-2 border border-slate-200 rounded-xl bg-white font-bold">
                  {rooms.map((rm) => (
                    <option key={rm.id} value={rm.id}>{rm.name} (${rm.baseRate}/noche)</option>
                  ))}
                </select>
                <input required placeholder="Nombre completo del huésped *" value={form.guestName} onChange={(e) => setForm({ ...form, guestName: e.target.value })} className="sm:col-span-2 px-3 py-2 border border-slate-200 rounded-xl" />
                <input type="email" placeholder="Correo del huésped" value={form.guestEmail} onChange={(e) => setForm({ ...form, guestEmail: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-xl" />
                <input placeholder="WhatsApp / Teléfono" value={form.guestPhone} onChange={(e) => setForm({ ...form, guestPhone: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-xl" />
                <div>
                  <label className="font-bold text-slate-500">Check-in</label>
                  <input type="date" required value={form.checkIn} onChange={(e) => setForm({ ...form, checkIn: e.target.value })} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" />
                </div>
                <div>
                  <label className="font-bold text-slate-500">Check-out</label>
                  <input type="date" required value={form.checkOut} onChange={(e) => setForm({ ...form, checkOut: e.target.value })} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" />
                </div>
                <div>
                  <label className="font-bold text-slate-500">Adultos</label>
                  <input type="number" min={1} value={form.adults} onChange={(e) => setForm({ ...form, adults: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" />
                </div>
                <div>
                  <label className="font-bold text-slate-500">Niños</label>
                  <input type="number" min={0} value={form.children} onChange={(e) => setForm({ ...form, children: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" />
                </div>
                <textarea rows={2} placeholder="Solicitudes especiales (luna de miel, cuna, alergias...)" value={form.specialRequests} onChange={(e) => setForm({ ...form, specialRequests: e.target.value })} className="sm:col-span-2 px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600">Cancelar</button>
              <button type="submit" disabled={rooms.length === 0} className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold disabled:opacity-40">Crear Reserva</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
