import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const workspaceId = (searchParams.get("workspace") || "").trim();

    if (!workspaceId) {
      return NextResponse.json({ brand: null });
    }

    const company = await prisma.companySettings.findUnique({
      where: { id: workspaceId },
      select: {
        id: true,
        brandName: true,
        logoPath: true,
        primaryColor: true,
      },
    });

    if (!company) {
      return NextResponse.json({ brand: null });
    }

    return NextResponse.json({
      brand: {
        workspaceId: company.id,
        brandName: company.brandName || "",
        logoPath: company.logoPath || "",
        primaryColor: company.primaryColor || "#22115d",
      },
    });
  } catch (err) {
    console.error("GET /api/public/brand error:", err);
    return NextResponse.json({ brand: null }, { status: 500 });
  }
}
