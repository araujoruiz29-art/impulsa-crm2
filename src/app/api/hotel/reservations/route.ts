import { NextRequest, NextResponse } from "next/server";
import { prisma, getCompanySettings } from "@/lib/prisma";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { calculateRoomQuotes, getOrCreateHotelProfile } from "@/lib/hotel-engine";
import { sendCorporateEmail } from "@/lib/email";

export async function GET(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const status = req.nextUrl.searchParams.get("status") || "ALL";
    const [company, profile, reservations, rooms] = await Promise.all([
      getCompanySettings(workspaceId),
      getOrCreateHotelProfile(workspaceId),
      prisma.hotelReservation.findMany({
        where: {
          workspaceId,
          ...(status !== "ALL" ? { status } : {}),
        },
        include: { roomType: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.hotelRoomType.findMany({
        where: { workspaceId, active: true },
        orderBy: { baseRate: "asc" },
      }),
    ]);

    return NextResponse.json({
      reservations,
      rooms,
      profile,
      company: {
        brandName: company.brandName,
        currency: company.defaultCurrency || "USD",
        phone: company.phone || company.whatsapp,
        email: company.email,
      },
    });
  } catch (err) {
    console.error("Hotel reservations GET error:", err);
    return NextResponse.json({ error: "Error cargando reservas" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const body = await req.json();
    const {
      roomId,
      checkIn,
      checkOut,
      adults = 2,
      children = 0,
      guestName,
      guestEmail = "",
      guestPhone = "",
      channel = "WHATSAPP",
      status = "CONFIRMADA",
      specialRequests = "",
    } = body;

    if (!roomId || !checkIn || !checkOut || !guestName) {
      return NextResponse.json(
        { error: "Completa habitación, fechas y nombre del huésped." },
        { status: 400 }
      );
    }

    const [profile, room, seasonalRates] = await Promise.all([
      getOrCreateHotelProfile(workspaceId),
      prisma.hotelRoomType.findFirst({ where: { id: roomId, workspaceId } }),
      prisma.hotelSeasonalRate.findMany({ where: { workspaceId, active: true } }),
    ]);

    if (!room) {
      return NextResponse.json({ error: "Habitación no encontrada." }, { status: 404 });
    }

    const [calc] = calculateRoomQuotes({
      profile,
      rooms: [room],
      seasonalRates,
      checkIn,
      checkOut,
      adults: Number(adults) || 2,
      children: Number(children) || 0,
    });

    // Also create / sync guest in CRM Client table so it appears in Kanban & Contactos!
    const client = await prisma.client.create({
      data: {
        workspaceId,
        company: String(guestName).trim(),
        contactName: String(guestName).trim(),
        email: String(guestEmail).trim(),
        phone: String(guestPhone).trim(),
        whatsapp: String(guestPhone).trim(),
        source: channel === "EMAIL" ? "CORREO" : channel === "INSTAGRAM" ? "INSTAGRAM" : "WHATSAPP",
        stage: status === "CONFIRMADA" ? "GANADO" : "COTIZADO",
        estimatedValue: calc.directTotal,
        notes: `🏨 Reserva Hotel: ${room.name} (${checkIn} → ${checkOut} · ${calc.nights} noches · ${adults} adultos${children ? `, ${children} niños` : ""}). ${specialRequests}`,
      },
    });

    const code = `RES-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const reservation = await prisma.hotelReservation.create({
      data: {
        workspaceId,
        code,
        clientId: client.id,
        roomTypeId: room.id,
        guestName: String(guestName).trim(),
        guestEmail: String(guestEmail).trim(),
        guestPhone: String(guestPhone).trim(),
        roomName: room.name,
        checkIn,
        checkOut,
        nights: calc.nights,
        adults: Number(adults) || 2,
        children: Number(children) || 0,
        nightlyRate: calc.nightlyRate,
        subtotal: calc.subtotal,
        taxes: calc.taxes,
        directTotal: calc.directTotal,
        otaEstimatedTotal: calc.otaEstimatedTotal,
        guestSavings: calc.guestSavings,
        otaCommissionSaved: calc.otaCommissionSaved,
        status,
        channel,
        createdBy: "AGENT",
        specialRequests: String(specialRequests || ""),
      },
    });

    return NextResponse.json({ reservation }, { status: 201 });
  } catch (err) {
    console.error("Hotel reservations POST error:", err);
    return NextResponse.json({ error: "Error creando reserva." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const body = await req.json();
    const id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "Falta id de reserva." }, { status: 400 });

    const existing = await prisma.hotelReservation.findFirst({ where: { id, workspaceId } });
    if (!existing) return NextResponse.json({ error: "Reserva no encontrada." }, { status: 404 });

    // Action: Send Email Voucher directly to guest
    if (body.action === "email_voucher") {
      const toEmail = String(body.toEmail || existing.guestEmail || "").trim();
      if (!toEmail) {
        return NextResponse.json({ error: "Esta reserva no tiene correo del huésped registrado." }, { status: 400 });
      }
      const [company, profile] = await Promise.all([
        getCompanySettings(workspaceId),
        getOrCreateHotelProfile(workspaceId),
      ]);
      const currency = company.defaultCurrency || "USD";
      const mail = await sendCorporateEmail({
        workspaceId,
        to: toEmail,
        subject: `🏨 Voucher de Reserva Directa ${existing.code} — ${company.brandName}`,
        text: [
          `¡Hola ${existing.guestName}!`,
          ``,
          `Confirmamos tu voucher de reserva directa en ${company.brandName} (${profile.city}, ${profile.country}):`,
          `- Código de reserva: ${existing.code}`,
          `- Habitación: ${existing.roomName}`,
          `- Check-in: ${existing.checkIn} (desde ${profile.checkInTime})`,
          `- Check-out: ${existing.checkOut} (hasta ${profile.checkOutTime})`,
          `- Noches: ${existing.nights} | Huéspedes: ${existing.adults} adultos, ${existing.children} niños`,
          `- Total Tarifa Directa: $${existing.directTotal} ${currency}`,
          `- Ahorro directo vs Booking/Expedia: $${existing.guestSavings} ${currency}`,
          `- Beneficios incluidos: ${profile.directBenefits}`,
          ``,
          profile.sinpePhone ? `SINPE Móvil para depósito: ${profile.sinpePhone} (${profile.sinpeHolder})` : "",
          profile.bankIban ? `IBAN: ${profile.bankIban}` : "",
          ``,
          `¡Te esperamos muy pronto!`,
        ]
          .filter(Boolean)
          .join("\n"),
      });
      if (mail.simulated) {
        return NextResponse.json(
          { error: "Configura primero tu correo SMTP en «Ember AI & Canales» para enviar vouchers por email." },
          { status: 400 }
        );
      }
      return NextResponse.json({ ok: true, message: `✅ Voucher ${existing.code} enviado a ${toEmail}.` });
    }

    const updated = await prisma.hotelReservation.update({
      where: { id },
      data: {
        ...(body.status ? { status: String(body.status) } : {}),
        ...(body.paymentStatus ? { paymentStatus: String(body.paymentStatus) } : {}),
        ...(body.amountPaid !== undefined ? { amountPaid: Number(body.amountPaid) || 0 } : {}),
        ...(body.specialRequests !== undefined ? { specialRequests: String(body.specialRequests) } : {}),
      },
    });

    // Keep CRM Kanban stage synced
    if (updated.clientId && body.status) {
      const stageMap: Record<string, string> = {
        CONFIRMADA: "GANADO",
        ENVIADA: "SEGUIMIENTO",
        CANCELADA: "PERDIDO",
      };
      if (stageMap[body.status]) {
        await prisma.client.updateMany({
          where: { id: updated.clientId, workspaceId },
          data: { stage: stageMap[body.status] },
        });
      }
    }

    return NextResponse.json({ ok: true, reservation: updated });
  } catch (err) {
    console.error("Hotel reservations PATCH error:", err);
    return NextResponse.json({ error: "Error actualizando reserva." }, { status: 500 });
  }
}
