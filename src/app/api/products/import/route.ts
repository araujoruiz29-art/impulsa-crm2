import { NextRequest, NextResponse } from "next/server";
import { requireOwnerOrAdmin } from "@/lib/workspace";
import { prisma } from "@/lib/prisma";
import {
  importCatalogFromPdfBase64,
  importCatalogFromPdfUrl,
  importCatalogFromWebsiteUrl,
  normalizeImportedRows,
  parseDelimitedTable,
  parseXlsxBuffer,
  upsertImportedProducts,
} from "@/lib/catalog-importer";

export async function POST(req: NextRequest) {
  try {
    const guard = await requireOwnerOrAdmin();
    if (!guard.ok) {
      return NextResponse.json({ error: guard.error }, { status: guard.status });
    }
    const workspaceId = guard.workspaceId;
    const body = await req.json();
    const source = String(body.source || "").toLowerCase();

    if (source === "url") {
      const url = String(body.url || "").trim();
      if (!url) {
        return NextResponse.json({ error: "Ingresa la URL de tu página web o tienda." }, { status: 400 });
      }
      const res = await importCatalogFromWebsiteUrl(workspaceId, url);
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: 400 });
      }
      await prisma.auditLog.create({
        data: {
          workspaceId,
          actorEmail: guard.session.email,
          actorRole: guard.session.role,
          action: "CATALOG_IMPORT_URL",
          entityType: "Product",
          entityId: workspaceId,
          summary: `Importación desde web (${url}): ${res.created} nuevos, ${res.updated} actualizados`,
        },
      }).catch(() => {});
      return NextResponse.json(res);
    }

    if (source === "csv") {
      const csvText = String(body.content || "").trim();
      if (!csvText) {
        return NextResponse.json({ error: "El archivo CSV está vacío." }, { status: 400 });
      }
      const rawRows = parseDelimitedTable(csvText);
      const normalized = normalizeImportedRows(rawRows);
      if (normalized.length === 0) {
        return NextResponse.json(
          { error: "No se encontraron filas válidas. Usa columnas como Nombre, Categoria, Precio, Descripcion." },
          { status: 400 }
        );
      }
      const saved = await upsertImportedProducts(workspaceId, normalized);
      return NextResponse.json({ ok: true, source: "CSV / Texto", ...saved });
    }

    if (source === "xlsx") {
      const base64 = String(body.base64 || "").trim();
      if (!base64) {
        return NextResponse.json({ error: "Archivo Excel vacío." }, { status: 400 });
      }
      const buf = Buffer.from(base64, "base64");
      if (buf.length > 6 * 1024 * 1024) {
        return NextResponse.json({ error: "El archivo Excel supera el límite de 6 MB." }, { status: 400 });
      }
      const rawRows = parseXlsxBuffer(buf);
      const normalized = normalizeImportedRows(rawRows);
      if (normalized.length === 0) {
        return NextResponse.json(
          {
            error:
              "No se encontraron filas de productos en la primera hoja del Excel. Usa encabezados como Nombre, Categoria, Precio, Descripcion.",
          },
          { status: 400 }
        );
      }
      const saved = await upsertImportedProducts(workspaceId, normalized);
      return NextResponse.json({ ok: true, source: "Excel (.xlsx)", ...saved });
    }

    if (source === "pdf_url") {
      const url = String(body.url || "").trim();
      if (!url) {
        return NextResponse.json({ error: "Ingresa el enlace público de tu PDF." }, { status: 400 });
      }
      const res = await importCatalogFromPdfUrl(workspaceId, url);
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: 400 });
      }
      return NextResponse.json(res);
    }

    if (source === "pdf") {
      const base64 = String(body.base64 || "").trim();
      const fileName = String(body.fileName || "catalogo.pdf").slice(0, 120);
      if (!base64) {
        return NextResponse.json({ error: "Archivo PDF vacío." }, { status: 400 });
      }
      const approxBytes = Math.ceil((base64.length * 3) / 4);
      if (approxBytes > 15 * 1024 * 1024) {
        return NextResponse.json(
          { error: "Este bloque de PDF supera el límite permitido. Usa un enlace público (hasta 25 MB) o divide el PDF." },
          { status: 400 }
        );
      }
      const res = await importCatalogFromPdfBase64({
        workspaceId,
        fileName,
        base64Data: base64,
      });
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: 400 });
      }
      return NextResponse.json(res);
    }

    return NextResponse.json({ error: "Fuente de importación no soportada." }, { status: 400 });
  } catch (err) {
    console.error("Catalog import error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error importando catálogo." },
      { status: 500 }
    );
  }
}
