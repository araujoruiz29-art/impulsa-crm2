import { NextRequest, NextResponse } from "next/server";
import { prisma, getCompanySettings } from "@/lib/prisma";
import { getActiveWorkspaceId } from "@/lib/workspace";

export async function GET(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const startParam = req.nextUrl.searchParams.get("start");
    const daysParam = Math.min(30, Math.max(7, Number(req.nextUrl.searchParams.get("days")) || 14));

    const startDate = startParam ? new Date(`${startParam}T00:00:00Z`) : new Date();
    startDate.setUTCHours(0, 0, 0, 0);

    const days: string[] = [];
    for (let i = 0; i < daysParam; i++) {
      const d = new Date(startDate);
      d.setUTCDate(d.getUTCDate() + i);
      days.push(d.toISOString().slice(0, 10));
    }

    const [company, rooms, reservations] = await Promise.all([
      getCompanySettings(workspaceId),
      prisma.hotelRoomType.findMany({
        where: { workspaceId, active: true },
        orderBy: { baseRate: "asc" },
      }),
      prisma.hotelReservation.findMany({
        where: {
          workspaceId,
          status: { in: ["CONFIRMADA", "ENVIADA"] },
        },
        orderBy: { checkIn: "asc" },
      }),
    ]);

    const matrix = rooms.map((room) => {
      const roomRes = reservations.filter((r) => r.roomTypeId === room.id);
      const daily = days.map((day) => {
        const overlapping = roomRes.filter((r) => day >= r.checkIn && day < r.checkOut);
        const bookedUnits = overlapping.length;
        const availableUnits = Math.max(0, room.totalUnits - bookedUnits);
        return {
          date: day,
          bookedUnits,
          availableUnits,
          occupancyPct: Math.round((bookedUnits / Math.max(1, room.totalUnits)) * 100),
          bookings: overlapping.map((b) => ({
            code: b.code,
            guestName: b.guestName,
            status: b.status,
            directTotal: b.directTotal,
          })),
        };
      });

      return {
        roomId: room.id,
        name: room.name,
        code: room.code,
        baseRate: room.baseRate,
        totalUnits: room.totalUnits,
        imageUrl: room.imageUrl,
        daily,
      };
    });

    return NextResponse.json({
      workspaceId,
      hotelName: company.brandName,
      currency: company.defaultCurrency || "USD",
      days,
      matrix,
      upcomingBookings: reservations.slice(0, 12),
    });
  } catch (err) {
    console.error("Hotel calendar API error:", err);
    return NextResponse.json({ error: "Error cargando calendario de ocupación." }, { status: 500 });
  }
}
