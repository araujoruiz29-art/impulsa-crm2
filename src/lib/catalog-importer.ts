import zlib from "zlib";
import { getIntegrationSettings, prisma } from "./prisma";
import { callGeminiResilient } from "./gemini";

export interface ImportedProductRow {
  sku: string;
  name: string;
  category: string;
  description: string;
  unit: string;
  price: number;
  cost: number;
  wholesaleMinQty: number;
  wholesalePrice: number | null;
  stock: number;
  imageUrl: string;
}

function cleanNumber(val: unknown): number {
  if (typeof val === "number" && Number.isFinite(val)) return Math.max(0, val);
  const str = String(val ?? "").replace(/[^\d.,-]/g, "").trim();
  if (!str) return 0;
  // Handle both "12,500.00" and "12.500,00"
  const lastDot = str.lastIndexOf(".");
  const lastComma = str.lastIndexOf(",");
  let normalized = str;
  if (lastComma > lastDot && str.length - lastComma <= 3) {
    normalized = str.replace(/\./g, "").replace(",", ".");
  } else {
    normalized = str.replace(/,/g, "");
  }
  const n = parseFloat(normalized);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

function makeSku(rawSku: unknown, name: string, index: number): string {
  const cleaned = String(rawSku || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 24);
  if (cleaned.length >= 2) return cleaned;
  const slug = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 10);
  return `${slug || "ITEM"}-${String(index + 1).padStart(3, "0")}`;
}

export function normalizeImportedRows(rows: Array<Record<string, unknown>>): ImportedProductRow[] {
  const out: ImportedProductRow[] = [];
  const usedSkus = new Set<string>();

  rows.forEach((r, idx) => {
    const name = String(r.name || r.nombre || r.producto || r.servicio || r.title || "").trim();
    if (!name || name.length < 2) return;

    let sku = makeSku(r.sku || r.codigo || r.code || r.referencia, name, idx);
    let suffix = 2;
    while (usedSkus.has(sku)) {
      sku = `${sku.slice(0, 20)}-${suffix++}`;
    }
    usedSkus.add(sku);

    const wp = cleanNumber(r.wholesalePrice ?? r.precioMayoreo ?? r.mayoreo);
    out.push({
      sku,
      name: name.slice(0, 140),
      category: String(r.category || r.categoria || "General").trim().slice(0, 60) || "General",
      description: String(r.description || r.descripcion || r.especificaciones || "").trim().slice(0, 800),
      unit: String(r.unit || r.unidad || "Unidad").trim().slice(0, 30) || "Unidad",
      price: cleanNumber(r.price ?? r.precio ?? r.tarifa ?? r.valor),
      cost: cleanNumber(r.cost ?? r.costo),
      wholesaleMinQty: Math.max(2, Math.floor(cleanNumber(r.wholesaleMinQty ?? r.minMayoreo) || 12)),
      wholesalePrice: wp > 0 ? wp : null,
      stock: Math.max(0, Math.floor(cleanNumber(r.stock ?? r.inventario ?? r.existencias) || 50)),
      imageUrl: String(r.imageUrl || r.imagen || r.foto || "").trim().slice(0, 400),
    });
  });

  return out;
}

export async function upsertImportedProducts(workspaceId: string, rows: ImportedProductRow[]) {
  let created = 0;
  let updated = 0;

  for (const row of rows.slice(0, 200)) {
    const existing = await prisma.product.findUnique({
      where: { workspaceId_sku: { workspaceId, sku: row.sku } },
      select: { id: true },
    });
    if (existing) {
      await prisma.product.update({
        where: { id: existing.id },
        data: {
          name: row.name,
          category: row.category,
          description: row.description,
          unit: row.unit,
          price: row.price,
          cost: row.cost,
          wholesaleMinQty: row.wholesaleMinQty,
          wholesalePrice: row.wholesalePrice,
          stock: row.stock,
          ...(row.imageUrl ? { imageUrl: row.imageUrl } : {}),
          active: true,
        },
      });
      updated++;
    } else {
      await prisma.product.create({
        data: {
          workspaceId,
          sku: row.sku,
          name: row.name,
          category: row.category,
          description: row.description,
          unit: row.unit,
          price: row.price,
          cost: row.cost,
          wholesaleMinQty: row.wholesaleMinQty,
          wholesalePrice: row.wholesalePrice,
          stock: row.stock,
          imageUrl: row.imageUrl,
          active: true,
        },
      });
      created++;
    }
  }

  return { created, updated, total: created + updated };
}

// ============================================================
// 1. CSV / TSV PARSER (RFC-4180, auto-detects comma/semicolon/tab)
// ============================================================
export function parseDelimitedTable(rawText: string): Array<Record<string, unknown>> {
  const text = rawText.replace(/^\ufeff/, "").replace(/\r\n/g, "\n").trim();
  if (!text) return [];

  const firstLine = text.split("\n")[0] || "";
  const sep =
    firstLine.includes("\t")
      ? "\t"
      : (firstLine.match(/;/g)?.length || 0) > (firstLine.match(/,/g)?.length || 0)
      ? ";"
      : ",";

  const rows: string[][] = [];
  let curRow: string[] = [];
  let curField = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        curField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        curField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === sep) {
      curRow.push(curField.trim());
      curField = "";
    } else if (ch === "\n") {
      curRow.push(curField.trim());
      if (curRow.some((c) => c.length > 0)) rows.push(curRow);
      curRow = [];
      curField = "";
    } else {
      curField += ch;
    }
  }
  curRow.push(curField.trim());
  if (curRow.some((c) => c.length > 0)) rows.push(curRow);

  if (rows.length < 2) return [];

  const headers = rows[0].map((h) =>
    h
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "")
  );

  return rows.slice(1).map((cols) => {
    const obj: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      const val = cols[idx] ?? "";
      if (/^(sku|codigo|cod|ref|referencia|id)$/.test(h)) obj.sku = val;
      else if (/^(nombre|name|producto|servicio|articulo|titulo|title|item)$/.test(h)) obj.name = val;
      else if (/^(categoria|category|tipo|linea|grupo|familia)$/.test(h)) obj.category = val;
      else if (/^(descripcion|description|detalle|detalles|especificaciones|specs|notas)$/.test(h))
        obj.description = val;
      else if (/^(unidad|unit|medida)$/.test(h)) obj.unit = val;
      else if (/^(precio|price|tarifa|valor|preciounitario|pvp)$/.test(h)) obj.price = val;
      else if (/^(costo|cost)$/.test(h)) obj.cost = val;
      else if (/^(preciomayoreo|mayoreo|wholesaleprice)$/.test(h)) obj.wholesalePrice = val;
      else if (/^(minmayoreo|wholesaleminqty|cantidadmayoreo)$/.test(h)) obj.wholesaleMinQty = val;
      else if (/^(stock|inventario|existencias|cantidad|qty|disponible)$/.test(h)) obj.stock = val;
      else if (/^(imagen|image|imageurl|foto|urlimagen)$/.test(h)) obj.imageUrl = val;
    });
    // Fallback positional mapping if headers were unconventional (Name, Price, Category, Description)
    if (!obj.name && cols[0]) {
      obj.name = cols[0];
      if (!obj.price && cols[1] && /\d/.test(cols[1])) obj.price = cols[1];
      if (!obj.category && cols[2]) obj.category = cols[2];
      if (!obj.description && cols[3]) obj.description = cols[3];
    }
    return obj;
  });
}

// ============================================================
// 2. ZERO-DEPENDENCY XLSX PARSER (reads ZIP + XML directly)
// ============================================================
function unzipEntries(buf: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>();
  // Locate End of Central Directory (EOCD) signature 0x06054b50
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return entries;

  const cdCount = buf.readUInt16LE(eocdOffset + 10);
  let cdOffset = buf.readUInt32LE(eocdOffset + 16);

  for (let n = 0; n < cdCount && cdOffset + 46 <= buf.length; n++) {
    if (buf.readUInt32LE(cdOffset) !== 0x02014b50) break;
    const compression = buf.readUInt16LE(cdOffset + 10);
    const compSize = buf.readUInt32LE(cdOffset + 20);
    const nameLen = buf.readUInt16LE(cdOffset + 28);
    const extraLen = buf.readUInt16LE(cdOffset + 30);
    const commentLen = buf.readUInt16LE(cdOffset + 32);
    const localHeaderOffset = buf.readUInt32LE(cdOffset + 42);
    const name = buf.subarray(cdOffset + 46, cdOffset + 46 + nameLen).toString("utf8");
    cdOffset += 46 + nameLen + extraLen + commentLen;

    if (localHeaderOffset + 30 > buf.length) continue;
    const localNameLen = buf.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const compSlice = buf.subarray(dataStart, dataStart + compSize);

    try {
      if (compression === 0) entries.set(name, compSlice);
      else if (compression === 8) entries.set(name, zlib.inflateRawSync(compSlice));
    } catch {
      // skip corrupt entry
    }
  }
  return entries;
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)));
}

function colRefToIndex(ref: string): number {
  const letters = ref.replace(/\d+/g, "").toUpperCase();
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, idx - 1);
}

export function parseXlsxBuffer(buf: Buffer): Array<Record<string, unknown>> {
  const entries = unzipEntries(buf);
  const sharedStringsXml = entries.get("xl/sharedStrings.xml")?.toString("utf8") || "";
  const sharedStrings: string[] = [];
  if (sharedStringsXml) {
    const siMatches = sharedStringsXml.match(/<si[\s\S]*?<\/si>/g) || [];
    for (const si of siMatches) {
      const tParts = Array.from(si.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)).map((m) =>
        decodeXmlEntities(m[1])
      );
      sharedStrings.push(tParts.join(""));
    }
  }

  const sheetXml =
    entries.get("xl/worksheets/sheet1.xml")?.toString("utf8") ||
    Array.from(entries.entries()).find(([k]) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))?.[1]?.toString("utf8") ||
    "";
  if (!sheetXml) return [];

  const grid: string[][] = [];
  const rowMatches = sheetXml.match(/<row[^>]*>[\s\S]*?<\/row>/g) || [];
  for (const rowXml of rowMatches) {
    const rowArr: string[] = [];
    const cellMatches = rowXml.match(/<c\b[^>]*>[\s\S]*?<\/c>/g) || [];
    for (const cellXml of cellMatches) {
      const refMatch = cellXml.match(/\br="([A-Z]+\d+)"/i);
      const typeMatch = cellXml.match(/\bt="([^"]+)"/i);
      const colIdx = refMatch ? colRefToIndex(refMatch[1]) : rowArr.length;
      const cellType = typeMatch ? typeMatch[1] : "";

      let val = "";
      if (cellType === "inlineStr") {
        val = Array.from(cellXml.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g))
          .map((m) => decodeXmlEntities(m[1]))
          .join("");
      } else {
        const vMatch = cellXml.match(/<v>([\s\S]*?)<\/v>/);
        const raw = vMatch ? vMatch[1] : "";
        if (cellType === "s") {
          val = sharedStrings[Number(raw)] || "";
        } else {
          val = decodeXmlEntities(raw);
        }
      }
      rowArr[colIdx] = val.trim();
    }
    if (rowArr.some((c) => c && c.length > 0)) {
      grid.push(rowArr.map((c) => c || ""));
    }
  }

  if (grid.length < 2) return [];
  const tsv = grid.map((r) => r.map((c) => c.replace(/\t|\n/g, " ")).join("\t")).join("\n");
  return parseDelimitedTable(tsv);
}

// ============================================================
// 3. WEBSITE / STORE URL IMPORTER (Shopify, WooCommerce, JSON-LD, AI)
// ============================================================
function isSafePublicUrl(rawUrl: string): URL | null {
  try {
    const u = new URL(rawUrl.trim());
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    const h = u.hostname.toLowerCase();
    if (
      h === "localhost" ||
      h === "127.0.0.1" ||
      h === "::1" ||
      h.endsWith(".local") ||
      /^10\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^169\.254\./.test(h)
    ) {
      return null;
    }
    return u;
  } catch {
    return null;
  }
}

function stripHtmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, "\n")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\n{2,}/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function extractJsonLdProducts(html: string): Array<Record<string, unknown>> {
  const found: Array<Record<string, unknown>> = [];
  const matches = html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const m of matches) {
    try {
      const parsed = JSON.parse(m[1]);
      const items = Array.isArray(parsed) ? parsed : parsed["@graph"] ? parsed["@graph"] : [parsed];
      for (const it of items) {
        if (!it || typeof it !== "object") continue;
        const t = String(it["@type"] || "").toLowerCase();
        if (t === "product" || t === "service") {
          const offer = Array.isArray(it.offers) ? it.offers[0] : it.offers;
          found.push({
            sku: it.sku || "",
            name: it.name || "",
            category: it.category || (t === "service" ? "Servicios" : "Productos"),
            description: it.description || "",
            price: offer?.price ?? 0,
            imageUrl: Array.isArray(it.image) ? it.image[0] : typeof it.image === "string" ? it.image : "",
          });
        }
      }
    } catch {
      // ignore invalid JSON-LD
    }
  }
  return found;
}

export async function importCatalogFromWebsiteUrl(workspaceId: string, rawUrl: string) {
  const url = isSafePublicUrl(rawUrl);
  if (!url) {
    return { ok: false as const, error: "Ingresa una URL pública válida (https://...)." };
  }

  const origin = url.origin;
  const fetchOpts = {
    headers: { "User-Agent": "ImpulsaCRM-CatalogBot/2.0" },
    cache: "no-store" as const,
  };

  // A. Try Shopify /products.json
  try {
    const shopifyRes = await fetch(`${origin}/products.json?limit=60`, fetchOpts);
    if (shopifyRes.ok) {
      const sData = await shopifyRes.json().catch(() => null);
      if (Array.isArray(sData?.products) && sData.products.length > 0) {
        const mapped = sData.products.map((p: Record<string, unknown>) => {
          const variants = Array.isArray(p.variants) ? (p.variants as Array<Record<string, unknown>>) : [];
          const images = Array.isArray(p.images) ? (p.images as Array<Record<string, unknown>>) : [];
          const v0 = variants[0] || {};
          return {
            sku: v0.sku || p.handle || "",
            name: p.title || "",
            category: p.product_type || "Tienda Online",
            description: stripHtmlToText(String(p.body_html || "")).slice(0, 500),
            price: v0.price || 0,
            imageUrl: images[0]?.src || "",
          };
        });
        const normalized = normalizeImportedRows(mapped);
        const saved = await upsertImportedProducts(workspaceId, normalized);
        return { ok: true as const, source: "Shopify JSON", ...saved };
      }
    }
  } catch {
    // Not Shopify
  }

  // B. Try WooCommerce Store API
  try {
    const wooRes = await fetch(`${origin}/wp-json/wc/store/v1/products?per_page=60`, fetchOpts);
    if (wooRes.ok) {
      const wData = await wooRes.json().catch(() => null);
      if (Array.isArray(wData) && wData.length > 0) {
        const mapped = wData.map((p: Record<string, unknown>) => {
          const prices = (p.prices as Record<string, unknown>) || {};
          const minorUnit = Number(prices.currency_minor_unit ?? 2);
          const rawPrice = Number(prices.price || 0);
          const price = minorUnit > 0 ? rawPrice / Math.pow(10, minorUnit) : rawPrice;
          const cats = Array.isArray(p.categories) ? (p.categories as Array<{ name?: string }>) : [];
          const imgs = Array.isArray(p.images) ? (p.images as Array<{ src?: string }>) : [];
          return {
            sku: p.sku || "",
            name: p.name || "",
            category: cats[0]?.name || "Tienda Online",
            description: stripHtmlToText(String(p.short_description || p.description || "")).slice(0, 500),
            price,
            imageUrl: imgs[0]?.src || "",
          };
        });
        const normalized = normalizeImportedRows(mapped);
        const saved = await upsertImportedProducts(workspaceId, normalized);
        return { ok: true as const, source: "WooCommerce API", ...saved };
      }
    }
  } catch {
    // Not WooCommerce
  }

  // C. Fetch HTML directly (JSON-LD + AI Extraction + KnowledgeDocument backup)
  const pageRes = await fetch(url.toString(), fetchOpts);
  if (!pageRes.ok) {
    return {
      ok: false as const,
      error: `No se pudo leer la página (${pageRes.status}). Verifica que la URL sea pública.`,
    };
  }
  const html = await pageRes.text();
  const ldRows = extractJsonLdProducts(html);
  const plainText = stripHtmlToText(html).slice(0, 14000);

  let extractedRows: Array<Record<string, unknown>> = ldRows;

  // Save/update a KnowledgeDocument with the website content so AI always knows what the business offers
  if (plainText.length >= 80) {
    const docTitle = `Catálogo y Servicios Web (${url.hostname})`;
    const existingDoc = await prisma.knowledgeDocument.findFirst({
      where: { workspaceId, title: docTitle },
    });
    const docBody = `Fuente web oficial: ${url.toString()}\n\n${plainText.slice(0, 6000)}`;
    if (existingDoc) {
      await prisma.knowledgeDocument.update({
        where: { id: existingDoc.id },
        data: { content: docBody, active: true },
      });
    } else {
      await prisma.knowledgeDocument.create({
        data: {
          workspaceId,
          title: docTitle,
          category: "Catálogo Web",
          fileName: url.hostname,
          content: docBody,
          active: true,
        },
      });
    }
  }

  // Use AI to extract products/services from page text if JSON-LD had < 2 items
  if (extractedRows.length < 2 && plainText.length >= 60) {
    const cfg = await getIntegrationSettings(workspaceId);
    if (cfg.aiApiKey && cfg.aiProvider === "gemini") {
      try {
        const prompt = `Extrae TODOS los productos o servicios que ofrece esta empresa según el texto de su sitio web.
Devuelve ÚNICAMENTE un JSON válido (sin texto adicional) con esta forma:
{"items":[{"sku":"","name":"...","category":"...","description":"...","unit":"Unidad","price":0}]}
Si un servicio no muestra precio explícito, coloca "price": 0.

URL: ${url.toString()}
TEXTO DEL SITIO:
${plainText.slice(0, 11000)}`;
        const ai = await callGeminiResilient({
          apiKey: cfg.aiApiKey,
          preferredModel: cfg.aiModel,
          parts: [{ text: prompt }],
          temperature: 0.15,
          maxOutputTokens: 2000,
        });
        const match = ai.text.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]);
          if (Array.isArray(parsed.items) && parsed.items.length > 0) {
            extractedRows = parsed.items;
          }
        }
      } catch {
        // Fall through
      }
    }
  }

  const normalized = normalizeImportedRows(extractedRows);
  if (normalized.length === 0) {
    return {
      ok: true as const,
      source: "Sitio Web (Base de Conocimiento)",
      created: 0,
      updated: 0,
      total: 0,
      knowledgeSaved: true,
      note: "Se guardó el contenido de tu sitio web en Conocimiento para el Agente IA. Para extraer ítems estructurados automáticamente desde sitios sin carrito, configura tu API Key de Gemini o sube un Excel/CSV.",
    };
  }

  const saved = await upsertImportedProducts(workspaceId, normalized);
  return {
    ok: true as const,
    source: ldRows.length >= 2 ? "Sitio Web (Schema.org)" : "Sitio Web + IA",
    knowledgeSaved: true,
    ...saved,
  };
}

// ============================================================
// 4. PDF CATALOG / PRICE LIST EXTRACTOR (Gemini Multimodal)
// ============================================================
export async function importCatalogFromPdfBase64(params: {
  workspaceId: string;
  fileName: string;
  base64Data: string;
}) {
  const cfg = await getIntegrationSettings(params.workspaceId);
  if (!cfg.aiApiKey || cfg.aiProvider !== "gemini") {
    return {
      ok: false as const,
      error:
        "Para leer catálogos PDF automáticamente necesitas tener tu API Key de Google Gemini configurada en Configuración → Agente de IA (también puedes subir tu catálogo en Excel .xlsx o .csv sin API Key).",
    };
  }

  const prompt = `Analiza este documento PDF (catálogo, portafolio o lista de precios) y extrae TODOS los productos o servicios que ofrece la empresa.
Devuelve ÚNICAMENTE un JSON válido (sin markdown ni texto extra) con esta estructura:
{"summary":"Resumen breve de lo que ofrece la empresa","items":[{"sku":"","name":"Nombre del producto o servicio","category":"Categoría","description":"Descripción o especificaciones","unit":"Unidad","price":0,"wholesalePrice":0}]}
Reglas:
- Si no tiene SKU, déjalo vacío "".
- Si no muestra precio explícito, coloca 0.
- Usa precios numéricos limpios (sin símbolos de moneda).`;

  const ai = await callGeminiResilient({
    apiKey: cfg.aiApiKey,
    preferredModel: cfg.aiModel,
    parts: [
      {
        inlineData: {
          mimeType: "application/pdf",
          data: params.base64Data,
        },
      },
      { text: prompt },
    ],
    temperature: 0.15,
    maxOutputTokens: 2500,
  });

  const match = ai.text.match(/\{[\s\S]*\}/);
  if (!match) {
    return {
      ok: false as const,
      error: "No se pudieron identificar productos estructurados en el PDF. Verifica que el PDF sea legible.",
    };
  }

  const parsed = JSON.parse(match[0]);
  const rawItems: Array<Record<string, unknown>> = Array.isArray(parsed.items) ? parsed.items : [];
  const normalized = normalizeImportedRows(rawItems);

  if (parsed.summary) {
    await prisma.knowledgeDocument.create({
      data: {
        workspaceId: params.workspaceId,
        title: `Catálogo PDF: ${params.fileName.replace(/\.pdf$/i, "")}`,
        category: "Catálogo PDF",
        fileName: params.fileName,
        content: `${String(parsed.summary)}\n\nProductos/Servicios extraídos (${normalized.length}):\n${normalized
          .slice(0, 50)
          .map((p) => `- ${p.name} (${p.category}): ${p.price} — ${p.description}`)
          .join("\n")}`,
        active: true,
      },
    }).catch(() => {});
  }

  if (normalized.length === 0) {
    return {
      ok: false as const,
      error: "El PDF fue leído pero no se encontraron líneas de productos o servicios.",
    };
  }

  const saved = await upsertImportedProducts(params.workspaceId, normalized);
  return {
    ok: true as const,
    source: `PDF + Gemini (${ai.modelUsed})`,
    ...saved,
  };
}

function normalizePdfDownloadUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  const driveMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (driveMatch) {
    return `https://drive.google.com/uc?export=download&id=${driveMatch[1]}`;
  }
  return trimmed;
}

async function uploadPdfToGeminiFiles(apiKey: string, buf: Buffer, displayName: string): Promise<string> {
  const initRes = await fetch(
    `https://generativelanguage.googleapis.com/upload/v1beta/files?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: {
        "X-Goog-Upload-Protocol": "resumable",
        "X-Goog-Upload-Command": "start",
        "X-Goog-Upload-Header-Content-Length": String(buf.length),
        "X-Goog-Upload-Header-Content-Type": "application/pdf",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ file: { display_name: displayName } }),
    }
  );
  const uploadUrl = initRes.headers.get("x-goog-upload-url");
  if (!initRes.ok || !uploadUrl) {
    throw new Error(`No se pudo iniciar la subida del PDF a Gemini (${initRes.status}).`);
  }

  const upRes = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      "Content-Length": String(buf.length),
      "X-Goog-Upload-Offset": "0",
      "X-Goog-Upload-Command": "upload, finalize",
    },
    body: new Uint8Array(buf),
  });
  const upData = await upRes.json().catch(() => ({}));
  const fileUri = upData?.file?.uri;
  if (!upRes.ok || !fileUri) {
    throw new Error(upData?.error?.message || `Error subiendo PDF a Gemini (${upRes.status}).`);
  }
  return String(fileUri);
}

export async function importCatalogFromPdfUrl(workspaceId: string, rawUrl: string) {
  const normalizedUrl = normalizePdfDownloadUrl(rawUrl);
  const url = isSafePublicUrl(normalizedUrl);
  if (!url) {
    return { ok: false as const, error: "Ingresa una URL pública válida de PDF (https://... o Google Drive público)." };
  }

  const cfg = await getIntegrationSettings(workspaceId);
  if (!cfg.aiApiKey || cfg.aiProvider !== "gemini") {
    return {
      ok: false as const,
      error: "Para leer catálogos PDF automáticamente necesitas configurar tu API Key de Google Gemini en Configuración → Agente de IA.",
    };
  }

  const res = await fetch(url.toString(), {
    headers: { "User-Agent": "ImpulsaCRM-CatalogBot/2.0" },
    cache: "no-store",
  });
  if (!res.ok) {
    return { ok: false as const, error: `No se pudo descargar el PDF (${res.status}). Verifica que el enlace sea público.` };
  }

  const arrayBuf = await res.arrayBuffer();
  const buf = Buffer.from(arrayBuf);
  if (buf.length > 25 * 1024 * 1024) {
    return { ok: false as const, error: "El PDF supera el límite de 25 MB." };
  }
  if (buf.subarray(0, 4).toString("utf8") !== "%PDF") {
    return {
      ok: false as const,
      error: "El enlace no devolvió un archivo PDF válido (si es Google Drive, asegúrate de que esté compartido como 'Cualquier persona con el enlace').",
    };
  }

  const fileName = decodeURIComponent(url.pathname.split("/").pop() || "catalogo.pdf").slice(0, 100);

  if (buf.length <= 10 * 1024 * 1024) {
    return importCatalogFromPdfBase64({
      workspaceId,
      fileName,
      base64Data: buf.toString("base64"),
    });
  }

  // Large PDF (10-25 MB): upload via Gemini Files API
  const fileUri = await uploadPdfToGeminiFiles(cfg.aiApiKey, buf, fileName);
  const prompt = `Analiza este documento PDF (catálogo, portafolio o lista de precios) y extrae TODOS los productos o servicios que ofrece la empresa.
Devuelve ÚNICAMENTE un JSON válido (sin markdown ni texto extra) con esta estructura:
{"summary":"Resumen breve de lo que ofrece la empresa","items":[{"sku":"","name":"Nombre del producto o servicio","category":"Categoría","description":"Descripción o especificaciones","unit":"Unidad","price":0,"wholesalePrice":0}]}`;

  const ai = await callGeminiResilient({
    apiKey: cfg.aiApiKey,
    preferredModel: cfg.aiModel,
    parts: [
      { fileData: { mimeType: "application/pdf", fileUri } },
      { text: prompt },
    ],
    temperature: 0.15,
    maxOutputTokens: 2500,
  });

  const match = ai.text.match(/\{[\s\S]*\}/);
  if (!match) {
    return { ok: false as const, error: "No se pudieron identificar productos estructurados en el PDF." };
  }

  const parsed = JSON.parse(match[0]);
  const rawItems: Array<Record<string, unknown>> = Array.isArray(parsed.items) ? parsed.items : [];
  const normalized = normalizeImportedRows(rawItems);

  if (parsed.summary) {
    await prisma.knowledgeDocument.create({
      data: {
        workspaceId,
        title: `Catálogo PDF: ${fileName.replace(/\.pdf$/i, "")}`,
        category: "Catálogo PDF",
        fileName,
        content: `${String(parsed.summary)}\n\nProductos/Servicios extraídos (${normalized.length}):\n${normalized
          .slice(0, 50)
          .map((p) => `- ${p.name} (${p.category}): ${p.price} — ${p.description}`)
          .join("\n")}`,
        active: true,
      },
    }).catch(() => {});
  }

  if (normalized.length === 0) {
    return { ok: false as const, error: "El PDF fue leído pero no se encontraron líneas de productos o servicios." };
  }

  const saved = await upsertImportedProducts(workspaceId, normalized);
  return {
    ok: true as const,
    source: `PDF URL + Gemini (${ai.modelUsed})`,
    ...saved,
  };
}
