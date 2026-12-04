import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveWorkspaceId } from "@/lib/workspace";

export async function GET(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    const segment = (searchParams.get("segment") || "").trim();
    const accountType = (searchParams.get("accountType") || "").trim();

    const accounts = await prisma.account.findMany({
      where: {
        workspaceId,
        ...(segment && segment !== "ALL" ? { segment } : {}),
        ...(accountType && accountType !== "ALL" ? { accountType } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q } },
                { industry: { contains: q } },
                { email: { contains: q } },
                { phone: { contains: q } },
                { city: { contains: q } },
              ],
            }
          : {}),
      },
      include: {
        _count: {
          select: { contacts: true, deals: true, tickets: true },
        },
        deals: {
          select: { id: true, amount: true, stage: true, probability: true },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    const enriched = accounts.map((acc) => {
      const openDealsValue = acc.deals
        .filter((d) => d.stage !== "GANADO" && d.stage !== "PERDIDO")
        .reduce((sum, d) => sum + (d.amount || 0), 0);
      const wonDealsValue = acc.deals
        .filter((d) => d.stage === "GANADO")
        .reduce((sum, d) => sum + (d.amount || 0), 0);
      return {
        ...acc,
        openDealsValue,
        wonDealsValue,
      };
    });

    return NextResponse.json({ accounts: enriched });
  } catch (err) {
    console.error("GET /api/accounts error:", err);
    return NextResponse.json({ error: "Error cargando cuentas." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const body = await req.json();
    const name = String(body.name || "").trim();
    if (!name) {
      return NextResponse.json({ error: "El nombre de la cuenta/empresa es obligatorio." }, { status: 400 });
    }

    const account = await prisma.account.create({
      data: {
        workspaceId,
        name,
        industry: String(body.industry || "").trim(),
        segment: String(body.segment || "PYME").trim(),
        accountType: String(body.accountType || "CLIENTE").trim(),
        website: String(body.website || "").trim(),
        phone: String(body.phone || "").trim(),
        email: String(body.email || "").trim(),
        city: String(body.city || "").trim(),
        country: String(body.country || "Costa Rica").trim(),
        annualRevenue: Number(body.annualRevenue) || 0,
        employees: Math.max(0, Math.round(Number(body.employees) || 0)),
        owner: String(body.owner || "Asesor").trim(),
        notes: String(body.notes || "").trim(),
        customFieldsJson:
          typeof body.customFields === "object" && body.customFields !== null
            ? JSON.stringify(body.customFields)
            : String(body.customFieldsJson || "{}"),
      },
    });

    return NextResponse.json({ account }, { status: 201 });
  } catch (err) {
    console.error("POST /api/accounts error:", err);
    return NextResponse.json({ error: "No se pudo crear la cuenta." }, { status: 500 });
  }
}
