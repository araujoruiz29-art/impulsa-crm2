import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function toIcsDate(isoDate: string) {
  return isoDate.replace(/-/g, "");
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ workspace: string }> }
) {
  try {
    const { workspace } = await context.params;
    const company = await prisma.companySettings.findUnique({ where: { id: workspace } });
    if (!company || !company.active) {
      return new NextResponse("Hotel no encontrado", { status: 404 });
    }

    const bookings = await prisma.hotelReservation.findMany({
      where: { workspaceId: workspace, status: "CONFIRMADA" },
      orderBy: { checkIn: "asc" },
    });

    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      `PRODID:-//StaySuite CRM-AI//${company.brandName}//ES`,
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      `X-WR-CALNAME:${company.brandName} - Reservas Directas StaySuite`,
    ];

    for (const b of bookings) {
      lines.push("BEGIN:VEVENT");
      lines.push(`UID:${b.code}@impulsacrm.hotel`);
      lines.push(`DTSTART;VALUE=DATE:${toIcsDate(b.checkIn)}`);
      lines.push(`DTEND;VALUE=DATE:${toIcsDate(b.checkOut)}`);
      lines.push(`SUMMARY:${b.roomName} — ${b.guestName} (${b.code})`);
      lines.push(
        `DESCRIPTION:Reserva Directa StaySuite | ${b.adults} adultos | Total $${b.directTotal} ${company.defaultCurrency || "USD"}`
      );
      lines.push("STATUS:CONFIRMED");
      lines.push("END:VEVENT");
    }

    lines.push("END:VCALENDAR");

    return new NextResponse(lines.join("\r\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `inline; filename="staysuite-${workspace}.ics"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Hotel iCal export error:", err);
    return new NextResponse("Error generando calendario iCal", { status: 500 });
  }
}
