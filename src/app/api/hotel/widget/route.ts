import { NextRequest, NextResponse } from "next/server";
import { prisma, getIntegrationSettings } from "@/lib/prisma";
import {
  calculateRoomQuotes,
  generateHotelEmberReply,
  getOrCreateHotelProfile,
} from "@/lib/hotel-engine";
import { resolveEnabledModules } from "@/lib/plans";

// Public Webchat API for StaySuite Hotel Mode (config, multilingual Ember AI chat, instant direct booking)
export async function GET(req: NextRequest) {
  try {
    const workspaceId = (req.nextUrl.searchParams.get("workspace") || "default").trim();
    const company = await prisma.companySettings.findUnique({ where: { id: workspaceId } });
    if (!company || !company.active) {
      return NextResponse.json({ error: "Hotel no encontrado o inactivo." }, { status: 404 });
    }
    const profile = await getOrCreateHotelProfile(workspaceId);
    const roomsCount = await prisma.hotelRoomType.count({ where: { workspaceId, active: true } });

    return NextResponse.json({
      property: {
        workspaceId: company.id,
        name: company.brandName,
        city: profile.city,
        country: profile.country,
        stars: profile.stars,
        currency: company.defaultCurrency || "USD",
        directDiscountPct: profile.directDiscountPct,
        directBenefits: profile.directBenefits,
        botName: profile.botName || "Ember",
        botWelcomeMessage: profile.botWelcomeMessage,
        roomsCount,
      },
    });
  } catch (err) {
    console.error("Hotel widget GET error:", err);
    return NextResponse.json({ error: "Error cargando configuración del webchat." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const workspaceId = String(body.workspaceId || "default").trim();
    const action = String(body.action || "chat");

    const company = await prisma.companySettings.findUnique({ where: { id: workspaceId } });
    if (!company || !company.active) {
      return NextResponse.json({ error: "Hotel no encontrado o inactivo." }, { status: 404 });
    }

    const enabled = resolveEnabledModules(company.plan, company.enabledModulesJson);
    if (!enabled.includes("hotel_mode")) {
      return NextResponse.json({ error: "Modo Hotel no activo en este espacio." }, { status: 403 });
    }

    const [profile, rooms, seasonalRates] = await Promise.all([
      getOrCreateHotelProfile(workspaceId),
      prisma.hotelRoomType.findMany({ where: { workspaceId, active: true } }),
      prisma.hotelSeasonalRate.findMany({ where: { workspaceId, active: true } }),
    ]);

    // ACTION 1: Confirm Direct Reservation from Webchat (creates HotelReservation + CRM Client + Inbox Message + SellerAlert!)
    if (action === "book") {
      const {
        roomId,
        checkIn,
        checkOut,
        adults = 2,
        children = 0,
        guestName,
        guestEmail = "",
        guestPhone = "",
        specialRequests = "",
        conversationId,
        clientId,
      } = body;

      if (!roomId || !checkIn || !checkOut || !guestName) {
        return NextResponse.json(
          { error: "Completa nombre, habitación y fechas para confirmar." },
          { status: 400 }
        );
      }

      const room = rooms.find((r) => r.id === roomId);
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

      let resolvedClientId = typeof clientId === "string" && clientId ? clientId : "";
      if (resolvedClientId) {
        await prisma.client.updateMany({
          where: { id: resolvedClientId, workspaceId },
          data: {
            company: String(guestName).trim(),
            contactName: String(guestName).trim(),
            email: String(guestEmail).trim(),
            phone: String(guestPhone).trim(),
            whatsapp: String(guestPhone).trim(),
            stage: "GANADO",
            estimatedValue: calc.directTotal,
          },
        });
      } else {
        const createdClient = await prisma.client.create({
          data: {
            workspaceId,
            company: String(guestName).trim(),
            contactName: String(guestName).trim(),
            email: String(guestEmail).trim(),
            phone: String(guestPhone).trim(),
            whatsapp: String(guestPhone).trim(),
            source: "WHATSAPP",
            stage: "GANADO",
            estimatedValue: calc.directTotal,
            notes: `🏨 Reserva Directa Webchat: ${room.name} (${checkIn} → ${checkOut})`,
          },
        });
        resolvedClientId = createdClient.id;
      }

      const code = `RES-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const reservation = await prisma.hotelReservation.create({
        data: {
          workspaceId,
          code,
          clientId: resolvedClientId,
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
          status: "CONFIRMADA",
          channel: "WEBCHAT",
          createdBy: "AI",
          specialRequests: String(specialRequests || ""),
        },
      });

      // Notify reception via SellerAlert
      await prisma.sellerAlert.create({
        data: {
          workspaceId,
          clientId: resolvedClientId,
          conversationId: typeof conversationId === "string" ? conversationId : "",
          title: `🏨 Nueva Reserva Directa Webchat ${code} — ${guestName}`,
          buyingSignals: `${room.name} · ${checkIn} → ${checkOut} (${calc.nights} noches) · $${calc.directTotal} (Ahorro OTA: $${calc.otaCommissionSaved})`,
          suggestedNextStep: `Enviar bienvenida y voucher ${code} por WhatsApp/Email.`,
          score: 100,
          priority: "ALTA",
        },
      });

      if (typeof conversationId === "string" && conversationId) {
        const currency = company.defaultCurrency || "USD";
        const msgBody = `🎉 ¡Reserva Directa Confirmada ${code}!\n🏨 ${room.name}\n📅 ${checkIn} → ${checkOut} (${calc.nights} noches)\n💳 Total Tarifa Directa: $${calc.directTotal} ${currency} (ahorraste $${calc.guestSavings} vs Booking.com)`;
        await prisma.message.create({
          data: {
            conversationId,
            direction: "OUTBOUND",
            senderName: `${profile.botName || "Ember"} AI`,
            senderRole: "AI",
            body: msgBody,
          },
        });
        await prisma.conversation.updateMany({
          where: { id: conversationId, workspaceId },
          data: {
            subject: `🏨 Reserva ${code} · ${guestName}`,
            lastMessagePreview: msgBody.slice(0, 140),
            lastMessageAt: new Date(),
            unreadCount: { increment: 1 },
          },
        });
      }

      return NextResponse.json({ ok: true, reservation, quote: calc }, { status: 201 });
    }

    // ACTION 2: Chat with Ember AI Hotel Concierge (persists live in impulsa CRM Bandeja Omnicanal!)
    const message = String(body.message || "").trim();
    if (!message) {
      return NextResponse.json({ error: "Mensaje requerido." }, { status: 400 });
    }

    const [integrations, docs] = await Promise.all([
      getIntegrationSettings(workspaceId),
      prisma.knowledgeDocument.findMany({ where: { workspaceId, active: true }, take: 15 }),
    ]);

    let convId = typeof body.conversationId === "string" ? body.conversationId : "";
    let clientId = typeof body.clientId === "string" ? body.clientId : "";

    if (!clientId) {
      const guestClient = await prisma.client.create({
        data: {
          workspaceId,
          company: String(body.visitorName || "Viajero Webchat"),
          contactName: String(body.visitorName || "Viajero Webchat"),
          source: "WHATSAPP",
          stage: "NUEVO",
          notes: "Consulta iniciada desde Webchat Hotel StaySuite 24/7",
        },
      });
      clientId = guestClient.id;
    }

    if (!convId) {
      const conv = await prisma.conversation.create({
        data: {
          workspaceId,
          clientId,
          channel: "WHATSAPP",
          externalId: `webchat:${clientId}`,
          subject: "🏨 Webchat Hotel · Ember AI",
          status: "ABIERTA",
          unreadCount: 1,
          lastMessagePreview: message.slice(0, 140),
          lastMessageAt: new Date(),
        },
      });
      convId = conv.id;
    }

    await prisma.message.create({
      data: {
        conversationId: convId,
        direction: "INBOUND",
        senderName: String(body.visitorName || "Viajero Web"),
        senderRole: "CLIENT",
        body: message,
      },
    });

    const aiResult = await generateHotelEmberReply({
      company,
      profile,
      rooms,
      seasonalRates,
      docs,
      aiApiKey: integrations.aiApiKey || undefined,
      aiModel: integrations.aiModel || "gemini-2.5-flash",
      userMessage: message,
      explicitDates:
        body.checkIn && body.checkOut
          ? {
              checkIn: String(body.checkIn),
              checkOut: String(body.checkOut),
              adults: Number(body.adults) || 2,
              children: Number(body.children) || 0,
            }
          : undefined,
    });

    const aiMsg = await prisma.message.create({
      data: {
        conversationId: convId,
        direction: "OUTBOUND",
        senderName: `${profile.botName || "Ember"} AI`,
        senderRole: "AI",
        body: aiResult.replyText,
      },
    });

    const best = aiResult.quotes[0];
    if (best) {
      await prisma.client.updateMany({
        where: { id: clientId, workspaceId },
        data: {
          stage: "COTIZADO",
          estimatedValue: best.directTotal,
          notes: `🏨 Cotizó ${best.name} (${best.checkIn} → ${best.checkOut} · ${best.nights}n · $${best.directTotal})`,
        },
      });
    }

    if (aiResult.needsHuman) {
      await prisma.sellerAlert.create({
        data: {
          workspaceId,
          clientId,
          conversationId: convId,
          title: "🏨 Huésped en Webchat solicita atención humana / grupo",
          buyingSignals: message.slice(0, 200),
          suggestedNextStep: "Responder al viajero desde Bandeja Omnicanal.",
          score: 90,
          priority: "ALTA",
        },
      });
    }

    await prisma.conversation.updateMany({
      where: { id: convId, workspaceId },
      data: {
        lastMessagePreview: aiResult.replyText.slice(0, 140),
        lastMessageAt: new Date(),
        unreadCount: { increment: 1 },
      },
    });

    return NextResponse.json({
      conversationId: convId,
      clientId,
      messageId: aiMsg.id,
      replyText: aiResult.replyText,
      language: aiResult.language,
      intent: aiResult.intent,
      quotes: aiResult.quotes,
      quickReplies: aiResult.quickReplies,
      needsHuman: aiResult.needsHuman,
    });
  } catch (err) {
    console.error("Hotel widget POST error:", err);
    return NextResponse.json({ error: "Error procesando consulta del webchat." }, { status: 500 });
  }
}
