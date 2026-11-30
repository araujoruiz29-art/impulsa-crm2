import { NextRequest, NextResponse } from "next/server";
import { requireOwnerOrAdmin } from "@/lib/workspace";

// Live CABYS lookup against Ministerio de Hacienda CR API
export async function GET(req: NextRequest) {
  const guard = await requireOwnerOrAdmin();
  if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });

  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  if (!q || q.length < 2) {
    return NextResponse.json({ items: [] });
  }

  try {
    const isCode = /^\d{13}$/.test(q);
    const url = isCode
      ? `https://api.hacienda.go.cr/fe/cabys?codigo=${encodeURIComponent(q)}`
      : `https://api.hacienda.go.cr/fe/cabys?q=${encodeURIComponent(q)}`;

    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) {
      return NextResponse.json({ items: [], error: `Hacienda CABYS respondió ${res.status}` });
    }
    const data = (await res.json()) as
      | Array<{ codigo: string; descripcion: string; impuesto: number }>
      | { cabys?: Array<{ codigo: string; descripcion: string; impuesto: number }> };
    const list = Array.isArray(data) ? data : data.cabys || [];
    return NextResponse.json({
      items: list.slice(0, 15).map((c) => ({
        codigo: c.codigo,
        descripcion: c.descripcion,
        impuesto: Number(c.impuesto) || 0,
      })),
    });
  } catch {
    return NextResponse.json({ items: [], error: "No se pudo consultar el catálogo CABYS de Hacienda." });
  }
}
