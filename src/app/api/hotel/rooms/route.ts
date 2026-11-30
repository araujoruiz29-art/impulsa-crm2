import { NextRequest, NextResponse } from "next/server";
import { prisma, getCompanySettings } from "@/lib/prisma";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { calculateRoomQuotes, getOrCreateHotelProfile } from "@/lib/hotel-engine";

export async function GET() {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const [company, profile, rooms, seasonalRates] = await Promise.all([
      getCompanySettings(workspaceId),
      getOrCreateHotelProfile(workspaceId),
      prisma.hotelRoomType.findMany({
        where: { workspaceId },
        orderBy: { baseRate: "asc" },
      }),
      prisma.hotelSeasonalRate.findMany({
        where: { workspaceId },
        orderBy: { startDate: "asc" },
      }),
    ]);
    return NextResponse.json({
      workspaceId,
      company: {
        brandName: company.brandName,
        currency: company.defaultCurrency || "USD",
        phone: company.phone || company.whatsapp,
        email: company.email,
      },
      profile,
      rooms,
      seasonalRates,
    });
  } catch (err) {
    console.error("Hotel rooms GET error:", err);
    return NextResponse.json({ error: "Error cargando habitaciones" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const body = await req.json();
    const profile = await getOrCreateHotelProfile(workspaceId);

    // 1. Live Rate & OTA Savings Simulator
    if (body.action === "simulate") {
      const [rooms, seasonalRates] = await Promise.all([
        prisma.hotelRoomType.findMany({ where: { workspaceId, active: true } }),
        prisma.hotelSeasonalRate.findMany({ where: { workspaceId, active: true } }),
      ]);
      const quotes = calculateRoomQuotes({
        profile,
        rooms,
        seasonalRates,
        checkIn: String(body.checkIn || ""),
        checkOut: String(body.checkOut || ""),
        adults: Number(body.adults) || 2,
        children: Number(body.children) || 0,
      });
      return NextResponse.json({ ok: true, quotes });
    }

    // 2. 1-click starter rooms & seasons for brand new hotel workspaces
    if (body.action === "seed_starter") {
      const existingCount = await prisma.hotelRoomType.count({ where: { workspaceId } });
      if (existingCount === 0) {
        await prisma.hotelRoomType.createMany({
          data: [
            {
              workspaceId,
              code: "DELUXE-JARDIN",
              name: "Habitación Deluxe Vista Jardín",
              subtitle: "Ideal para parejas o escapadas de descanso",
              beds: "1 Cama King",
              sizeSqm: 42,
              viewType: "Vista al Jardín Tropical",
              baseRate: 185,
              maxAdults: 2,
              maxChildren: 1,
              totalUnits: 10,
              amenitiesJson: JSON.stringify(["Desayuno buffet", "Wi-Fi fibra", "A/C", "Terraza privada"]),
              imageUrl: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=80",
              featured: false,
            },
            {
              workspaceId,
              code: "JUNIOR-SUITE",
              name: "Junior Suite con Balcón Panorámico",
              subtitle: "Espacio amplio para familias o estancias largas",
              beds: "2 Camas Queen",
              sizeSqm: 58,
              viewType: "Vista Piscina y Montaña",
              baseRate: 265,
              maxAdults: 4,
              maxChildren: 2,
              totalUnits: 8,
              amenitiesJson: JSON.stringify(["Desayuno buffet", "Balcón panorámico", "Minibar", "Smart TV 55\""]),
              imageUrl: "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=900&q=80",
              featured: true,
            },
            {
              workspaceId,
              code: "MASTER-SUITE",
              name: "Master Suite Vista al Océano",
              subtitle: "Experiencia insignia de lujo con jacuzzi privado",
              beds: "1 Cama King + Sofá Cama",
              sizeSqm: 84,
              viewType: "Vista Panorámica al Océano",
              baseRate: 390,
              maxAdults: 3,
              maxChildren: 2,
              totalUnits: 4,
              amenitiesJson: JSON.stringify(["Desayuno buffet", "Jacuzzi privado", "Early check-in", "Botella de bienvenida"]),
              imageUrl: "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=900&q=80",
              featured: true,
            },
          ],
        });
      }
      const existingSeasons = await prisma.hotelSeasonalRate.count({ where: { workspaceId } });
      if (existingSeasons === 0) {
        const yr = new Date().getFullYear();
        await prisma.hotelSeasonalRate.createMany({
          data: [
            {
              workspaceId,
              name: "Temporada Alta (Navidad y Fin de Año)",
              startDate: `${yr}-12-15`,
              endDate: `${yr + 1}-01-10`,
              multiplier: 1.35,
              minNights: 3,
            },
            {
              workspaceId,
              name: "Temporada Verde (Promo Directa)",
              startDate: `${yr}-05-01`,
              endDate: `${yr}-10-31`,
              multiplier: 0.88,
              minNights: 1,
            },
          ],
        });
      }
      return NextResponse.json({ ok: true, message: "✅ Categorías base de habitaciones y temporadas creadas." });
    }

    // 3. Create seasonal rate
    if (body.kind === "season") {
      const season = await prisma.hotelSeasonalRate.create({
        data: {
          workspaceId,
          name: String(body.name || "Temporada Especial").trim(),
          startDate: String(body.startDate || "").trim(),
          endDate: String(body.endDate || "").trim(),
          multiplier: Number(body.multiplier) || 1.15,
          minNights: Number(body.minNights) || 1,
        },
      });
      return NextResponse.json({ season }, { status: 201 });
    }

    // 4. Create room category
    const name = String(body.name || "").trim();
    if (!name) {
      return NextResponse.json({ error: "Nombre de habitación requerido." }, { status: 400 });
    }
    const code =
      (String(body.code || name))
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "-")
        .slice(0, 18) +
      "-" +
      Math.floor(10 + Math.random() * 89);

    const room = await prisma.hotelRoomType.create({
      data: {
        workspaceId,
        code,
        name,
        subtitle: String(body.subtitle || ""),
        description: String(body.description || ""),
        maxAdults: Number(body.maxAdults) || 2,
        maxChildren: Number(body.maxChildren) || 1,
        beds: String(body.beds || "1 Cama King"),
        sizeSqm: Number(body.sizeSqm) || 48,
        viewType: String(body.viewType || "Vista al Jardín"),
        baseRate: Number(body.baseRate) || 195,
        extraAdultRate: Number(body.extraAdultRate) || 45,
        extraChildRate: Number(body.extraChildRate) || 25,
        totalUnits: Number(body.totalUnits) || 6,
        amenitiesJson: JSON.stringify(
          Array.isArray(body.amenities)
            ? body.amenities
            : String(body.amenities || "Desayuno buffet, Wi-Fi, Aire acondicionado")
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
        ),
        imageUrl: String(
          body.imageUrl ||
            "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=900&q=80"
        ),
      },
    });
    return NextResponse.json({ room }, { status: 201 });
  } catch (err) {
    console.error("Hotel rooms POST error:", err);
    return NextResponse.json({ error: "Error guardando habitación o temporada" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const body = await req.json();

    if (body.kind === "profile") {
      await getOrCreateHotelProfile(workspaceId);
      const updated = await prisma.hotelProfile.update({
        where: { id: workspaceId },
        data: {
          ...(body.city !== undefined ? { city: String(body.city) } : {}),
          ...(body.country !== undefined ? { country: String(body.country) } : {}),
          ...(body.stars !== undefined ? { stars: Math.max(1, Math.min(5, Number(body.stars) || 5)) } : {}),
          ...(body.otaCommissionPct !== undefined ? { otaCommissionPct: Number(body.otaCommissionPct) || 18 } : {}),
          ...(body.directDiscountPct !== undefined ? { directDiscountPct: Number(body.directDiscountPct) || 12 } : {}),
          ...(body.directBenefits !== undefined ? { directBenefits: String(body.directBenefits) } : {}),
          ...(body.checkInTime !== undefined ? { checkInTime: String(body.checkInTime) } : {}),
          ...(body.checkOutTime !== undefined ? { checkOutTime: String(body.checkOutTime) } : {}),
          ...(body.highlights !== undefined ? { highlights: String(body.highlights) } : {}),
          ...(body.aboutText !== undefined ? { aboutText: String(body.aboutText) } : {}),
          ...(body.heroImageUrl !== undefined ? { heroImageUrl: String(body.heroImageUrl) } : {}),
          ...(body.botName !== undefined ? { botName: String(body.botName) } : {}),
          ...(body.botWelcomeMessage !== undefined ? { botWelcomeMessage: String(body.botWelcomeMessage) } : {}),
          ...(body.sinpePhone !== undefined ? { sinpePhone: String(body.sinpePhone) } : {}),
          ...(body.sinpeHolder !== undefined ? { sinpeHolder: String(body.sinpeHolder) } : {}),
          ...(body.bankIban !== undefined ? { bankIban: String(body.bankIban) } : {}),
        },
      });
      if (body.currency === "USD" || body.currency === "CRC") {
        await prisma.companySettings.update({
          where: { id: workspaceId },
          data: { defaultCurrency: body.currency },
        });
      }
      return NextResponse.json({
        ok: true,
        profile: updated,
        ...(body.currency === "USD" || body.currency === "CRC" ? { currency: body.currency } : {}),
      });
    }

    if (body.kind === "room") {
      const roomId = String(body.id || "").trim();
      if (!roomId) return NextResponse.json({ error: "Falta id de habitación." }, { status: 400 });
      const existing = await prisma.hotelRoomType.findFirst({ where: { id: roomId, workspaceId } });
      if (!existing) return NextResponse.json({ error: "Habitación no encontrada." }, { status: 404 });

      const amenitiesJson =
        body.amenities !== undefined
          ? JSON.stringify(
              Array.isArray(body.amenities)
                ? body.amenities
                : String(body.amenities)
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean)
            )
          : undefined;

      const updatedRoom = await prisma.hotelRoomType.update({
        where: { id: roomId },
        data: {
          ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
          ...(body.subtitle !== undefined ? { subtitle: String(body.subtitle) } : {}),
          ...(body.description !== undefined ? { description: String(body.description) } : {}),
          ...(body.beds !== undefined ? { beds: String(body.beds) } : {}),
          ...(body.sizeSqm !== undefined ? { sizeSqm: Number(body.sizeSqm) || 45 } : {}),
          ...(body.viewType !== undefined ? { viewType: String(body.viewType) } : {}),
          ...(body.baseRate !== undefined ? { baseRate: Number(body.baseRate) || 195 } : {}),
          ...(body.extraAdultRate !== undefined ? { extraAdultRate: Number(body.extraAdultRate) || 45 } : {}),
          ...(body.extraChildRate !== undefined ? { extraChildRate: Number(body.extraChildRate) || 25 } : {}),
          ...(body.maxAdults !== undefined ? { maxAdults: Number(body.maxAdults) || 2 } : {}),
          ...(body.maxChildren !== undefined ? { maxChildren: Number(body.maxChildren) || 0 } : {}),
          ...(body.totalUnits !== undefined ? { totalUnits: Math.max(1, Number(body.totalUnits) || 1) } : {}),
          ...(amenitiesJson !== undefined ? { amenitiesJson } : {}),
          ...(body.imageUrl !== undefined ? { imageUrl: String(body.imageUrl) } : {}),
          ...(body.active !== undefined ? { active: Boolean(body.active) } : {}),
        },
      });
      return NextResponse.json({ ok: true, room: updatedRoom });
    }

    return NextResponse.json({ error: "Acción PATCH no reconocida" }, { status: 400 });
  } catch (err) {
    console.error("Hotel rooms PATCH error:", err);
    return NextResponse.json({ error: "Error actualizando perfil hotelero" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const { searchParams } = new URL(req.url);
    const roomId = searchParams.get("roomId");
    const seasonId = searchParams.get("seasonId");

    if (roomId) {
      await prisma.hotelRoomType.deleteMany({ where: { id: roomId, workspaceId } });
      return NextResponse.json({ ok: true });
    }
    if (seasonId) {
      await prisma.hotelSeasonalRate.deleteMany({ where: { id: seasonId, workspaceId } });
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "Falta roomId o seasonId" }, { status: 400 });
  } catch (err) {
    console.error("Hotel rooms DELETE error:", err);
    return NextResponse.json({ error: "Error eliminando registro" }, { status: 500 });
  }
}
