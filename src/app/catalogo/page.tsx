"use client";

import React, { useEffect, useState } from "react";
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  X,
  Package,
  Camera,
  Globe,
  FileSpreadsheet,
  FileText,
  Upload,
  Download,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { formatMoney, PRODUCT_CATEGORIES } from "@/lib/format";
import { ShoeVisionModal } from "@/components/ShoeVisionModal";

interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  description: string;
  unit: string;
  price: number;
  cost: number;
  wholesaleMinQty: number;
  wholesalePrice: number | null;
  active: boolean;
}

const EMPTY_PROD = {
  sku: "",
  name: "",
  category: "General",
  description: "",
  unit: "Unidad",
  price: 0,
  cost: 0,
  wholesaleMinQty: 12,
  wholesalePrice: "",
};

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
    reader.readAsDataURL(file);
  });
}

export default function CatalogoPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [allCategories, setAllCategories] = useState<string[]>([]);
  const [currency, setCurrency] = useState<"CRC" | "USD">("CRC");
  const [showPhotoLookup, setShowPhotoLookup] = useState(false);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [visionOpen, setVisionOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_PROD);

  // Import modal (Website URL / Excel-CSV / PDF)
  const [importOpen, setImportOpen] = useState(false);
  const [importTab, setImportTab] = useState<"url" | "excel" | "pdf">("url");
  const [importUrl, setImportUrl] = useState("");
  const [importPdfUrl, setImportPdfUrl] = useState("");
  const [importProgress, setImportProgress] = useState("");
  const [importing, setImporting] = useState(false);
  const [feedback, setFeedback] = useState("");

  const load = async () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (cat !== "ALL") params.set("category", cat);
    const [res, sRes, wsRes] = await Promise.all([
      fetch(`/api/products?${params.toString()}`),
      fetch("/api/settings"),
      fetch("/api/workspaces"),
    ]);
    const data = await res.json();
    const list: Product[] = data.products || [];
    setProducts(list);
    if (cat === "ALL" && !q) {
      const uniqueCats = Array.from(
        new Set(list.map((p) => (p.category || "").trim()).filter(Boolean))
      ).sort();
      setAllCategories(uniqueCats);
    }
    if (sRes.ok) {
      const sData = await sRes.json();
      setCurrency(sData?.company?.defaultCurrency === "USD" ? "USD" : "CRC");
    }
    if (wsRes.ok) {
      const wsData = await wsRes.json();
      setShowPhotoLookup(wsData?.activeWorkspaceId === "default");
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat]);

  const openNew = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_PROD,
      category: cat !== "ALL" ? cat : allCategories[0] || "General",
    });
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditingId(p.id);
    setForm({
      sku: p.sku,
      name: p.name,
      category: p.category,
      description: p.description,
      unit: p.unit,
      price: p.price,
      cost: p.cost,
      wholesaleMinQty: p.wholesaleMinQty,
      wholesalePrice: p.wholesalePrice ? String(p.wholesalePrice) : "",
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingId ? `/api/products/${editingId}` : "/api/products";
    const method = editingId ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setModalOpen(false);
      load();
    } else {
      const err = await res.json();
      alert(err.error || "Error guardando producto");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar este producto del catálogo?")) return;
    await fetch(`/api/products/${id}`, { method: "DELETE" });
    load();
  };

  const handleImportUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importUrl.trim()) return;
    setImporting(true);
    setFeedback("");
    try {
      const res = await fetch("/api/products/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: "url", url: importUrl.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        const msg =
          data.total > 0
            ? `✅ Importados ${data.total} productos/servicios desde ${data.source} (${data.created} nuevos, ${data.updated} actualizados).`
            : `✅ ${data.note || "Contenido web guardado en Conocimiento para el Agente IA."}`;
        setFeedback(msg);
        setImportOpen(false);
        setImportUrl("");
        setCat("ALL");
        await load();
      } else {
        setFeedback(`❌ ${data.error || "No se pudo leer la página web."}`);
      }
    } finally {
      setImporting(false);
    }
  };

  const handleImportSpreadsheet = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImporting(true);
    setFeedback("");
    try {
      const isXlsx = /\.xlsx$/i.test(file.name);
      const payload = isXlsx
        ? { source: "xlsx", fileName: file.name, base64: await fileToBase64(file) }
        : { source: "csv", fileName: file.name, content: await file.text() };

      const res = await fetch("/api/products/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback(
          `✅ Catálogo importado desde ${data.source}: ${data.total} ítems (${data.created} nuevos, ${data.updated} actualizados).`
        );
        setImportOpen(false);
        setCat("ALL");
        await load();
      } else {
        setFeedback(`❌ ${data.error || "No se pudo importar el archivo."}`);
      }
    } finally {
      setImporting(false);
    }
  };

  const uint8ToBase64 = (bytes: Uint8Array): string => {
    let binary = "";
    const step = 0x8000;
    for (let i = 0; i < bytes.length; i += step) {
      binary += String.fromCharCode(...bytes.subarray(i, i + step));
    }
    return btoa(binary);
  };

  const handleImportPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      setFeedback("❌ El archivo PDF supera el límite de 25 MB.");
      return;
    }
    setImporting(true);
    setImportProgress("");
    setFeedback("");
    try {
      const VERCEL_SAFE_RAW_BYTES = 2.8 * 1024 * 1024; // ~3.7MB base64, safely under Vercel's 4.5MB limit

      if (file.size <= VERCEL_SAFE_RAW_BYTES) {
        setImportProgress("Analizando PDF con IA...");
        const base64 = await fileToBase64(file);
        const res = await fetch("/api/products/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ source: "pdf", fileName: file.name, base64 }),
        });
        const data = await res.json();
        if (res.ok) {
          setFeedback(
            `✅ PDF procesado (${data.source}): ${data.total} productos/servicios extraídos (${data.created} nuevos, ${data.updated} actualizados).`
          );
          setImportOpen(false);
          setCat("ALL");
          await load();
        } else {
          setFeedback(`❌ ${data.error || "No se pudo leer el PDF."}`);
        }
        return;
      }

      // Large PDF (> 2.8 MB, up to 25 MB): split into page batches in browser with pdf-lib
      setImportProgress("Dividiendo PDF grande en partes para procesarlo sin límite...");
      const { PDFDocument } = await import("pdf-lib");
      const srcBytes = new Uint8Array(await file.arrayBuffer());
      const srcDoc = await PDFDocument.load(srcBytes, { ignoreEncryption: true });
      const totalPages = srcDoc.getPageCount();
      const avgBytesPerPage = file.size / Math.max(1, totalPages);
      const pagesPerBatch = Math.max(1, Math.min(12, Math.floor((2.2 * 1024 * 1024) / Math.max(1, avgBytesPerPage))));
      const totalBatches = Math.ceil(totalPages / pagesPerBatch);

      let totalCreated = 0;
      let totalUpdated = 0;
      let lastError = "";

      for (let b = 0; b < totalBatches; b++) {
        const startPage = b * pagesPerBatch;
        const endPage = Math.min(totalPages, startPage + pagesPerBatch);
        setImportProgress(
          `Procesando parte ${b + 1} de ${totalBatches} (páginas ${startPage + 1}-${endPage} de ${totalPages})...`
        );

        const chunkDoc = await PDFDocument.create();
        const pageIndices = Array.from({ length: endPage - startPage }, (_, idx) => startPage + idx);
        const copied = await chunkDoc.copyPages(srcDoc, pageIndices);
        copied.forEach((p) => chunkDoc.addPage(p));
        const chunkBytes = await chunkDoc.save();

        if (chunkBytes.length > 3.2 * 1024 * 1024) {
          lastError = `La página ${startPage + 1} pesa más de 3.2 MB por sí sola. Usa la opción de enlace público (Google Drive/Web) abajo para PDFs con imágenes muy pesadas.`;
          continue;
        }

        const res = await fetch("/api/products/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            source: "pdf",
            fileName: `${file.name} (p.${startPage + 1}-${endPage})`,
            base64: uint8ToBase64(chunkBytes),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          totalCreated += Number(data.created || 0);
          totalUpdated += Number(data.updated || 0);
        } else if (data.error) {
          lastError = data.error;
        }
      }

      if (totalCreated + totalUpdated > 0) {
        setFeedback(
          `✅ PDF grande procesado (${totalBatches} partes): ${totalCreated + totalUpdated} productos/servicios extraídos (${totalCreated} nuevos, ${totalUpdated} actualizados).`
        );
        setImportOpen(false);
        setCat("ALL");
        await load();
      } else {
        setFeedback(`❌ ${lastError || "No se pudieron extraer productos del PDF. Prueba subirlo a Google Drive y pegar el enlace público abajo."}`);
      }
    } catch (err) {
      setFeedback(`❌ ${err instanceof Error ? err.message : "Error procesando PDF."}`);
    } finally {
      setImportProgress("");
      setImporting(false);
    }
  };

  const handleImportPdfUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importPdfUrl.trim()) return;
    setImporting(true);
    setImportProgress("Descargando PDF desde enlace y analizando con IA (hasta 25 MB)...");
    setFeedback("");
    try {
      const res = await fetch("/api/products/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: "pdf_url", url: importPdfUrl.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback(
          `✅ PDF procesado (${data.source}): ${data.total} productos/servicios extraídos (${data.created} nuevos, ${data.updated} actualizados).`
        );
        setImportPdfUrl("");
        setImportOpen(false);
        setCat("ALL");
        await load();
      } else {
        setFeedback(`❌ ${data.error || "No se pudo leer el PDF desde el enlace."}`);
      }
    } finally {
      setImportProgress("");
      setImporting(false);
    }
  };

  const downloadCsvTemplate = () => {
    const csv =
      "SKU,Nombre,Categoria,Precio,Unidad,Stock,Descripcion\n" +
      "SRV-001,Consultoria Inicial,Servicios,75000,Sesion,99,Evaluacion y diagnostico personalizado\n" +
      "PROD-001,Paquete Basico,Paquetes,150000,Paquete,50,Incluye seguimiento y reporte final\n";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "plantilla-catalogo-impulsa.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const currSymbol = currency === "USD" ? "$" : "₡";
  const categorySuggestions = Array.from(new Set([...allCategories, ...PRODUCT_CATEGORIES]));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Catálogo de Productos y Servicios</h1>
          <p className="text-sm text-slate-500">
            Administra los productos y servicios de tu empresa ({currency === "USD" ? "Dólares $" : "Colones ₡"}) · Importa desde tu web, Excel o PDF para entrenar al Agente IA.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-indigo-50 text-[#22115d] border border-indigo-200 hover:bg-indigo-100 rounded-xl shadow-xs"
          >
            <Upload className="w-4 h-4" /> Importar (Web / Excel / PDF)
          </button>
          {showPhotoLookup && (
            <button
              onClick={() => setVisionOpen(true)}
              className="btn-brand inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-xl shadow-sm"
            >
              <Camera className="w-4 h-4" /> Buscar por Foto (Stock Web)
            </button>
          )}
          {products.length > 0 && (
            <button
              onClick={async () => {
                if (!confirm(`¿Vaciar los ${products.length} artículos del catálogo?`)) return;
                await fetch("/api/cleanup", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ clearProducts: true }),
                });
                load();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 rounded-xl shadow-xs"
            >
              <Trash2 className="w-4 h-4" /> Vaciar Catálogo
            </button>
          )}
          <button
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-[#0070C0] hover:bg-[#005a9e] text-white rounded-xl shadow-sm"
          >
            <Plus className="w-4 h-4" /> Nuevo Producto
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs font-medium text-sky-950 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#0070C0] shrink-0" /> {feedback}
          </span>
          <button type="button" onClick={() => setFeedback("")} className="font-bold">✕</button>
        </div>
      )}

      {/* Dynamic category pills + search */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setCat("ALL")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              cat === "ALL" ? "bg-[#0070C0] text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            Todos
          </button>
          {allCategories.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                cat === c ? "bg-[#0070C0] text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar producto, servicio, código SKU o especificación..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <button type="submit" className="px-4 py-2 text-sm font-semibold bg-slate-900 text-white rounded-xl">
            Buscar
          </button>
        </form>
      </div>

      {/* Empty state */}
      {products.length === 0 && (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
          <Package className="w-8 h-8 text-slate-300 mx-auto" />
          <div className="text-sm font-bold text-slate-700">Tu catálogo aún no tiene productos ni servicios</div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Agrega tu primer producto o servicio con tus propias categorías. El Agente IA 24/7 y el generador de Proformas PDF los usarán automáticamente.
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-indigo-50 text-[#22115d] border border-indigo-200 hover:bg-indigo-100 rounded-xl"
            >
              <Upload className="w-4 h-4" /> Importar desde Web, Excel o PDF
            </button>
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#0070C0] hover:bg-[#005a9e] text-white rounded-xl"
            >
              <Plus className="w-4 h-4" /> Crear manualmente
            </button>
          </div>
        </div>
      )}

      {/* Cards grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {products.map((p) => {
          const margin = p.price > 0 && p.cost > 0 ? Math.round(((p.price - p.cost) / p.price) * 100) : null;
          return (
            <div
              key={p.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-sky-50 text-[#0070C0]">
                    {p.category}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">{p.sku}</span>
                </div>
                <h3 className="font-bold text-slate-900 mt-2.5 flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-slate-400 shrink-0" />
                  {p.name}
                </h3>
                <p className="text-xs text-slate-500 whitespace-pre-line mt-1.5 line-clamp-3">
                  {p.description || "Sin descripción detallada."}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100">
                <div className="flex items-end justify-between">
                  <div>
                    <div className="text-[11px] text-slate-400">Precio unitario</div>
                    <div className="text-lg font-bold text-slate-900">
                      {formatMoney(p.price, currency)} <span className="text-xs font-normal text-slate-400">/ {p.unit}</span>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button
                      onClick={() => openEdit(p)}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(p.id)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500 mt-2">
                  <span>
                    {p.wholesalePrice
                      ? `Mayoreo (${p.wholesaleMinQty}+): ${formatMoney(p.wholesalePrice, currency)}`
                      : "Sin tarifa mayoreo"}
                  </span>
                  {margin !== null && (
                    <span className="text-emerald-700 font-semibold">Margen ~{margin}%</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">
                {editingId ? "Editar Producto / Servicio" : "Nuevo Producto o Servicio"}
              </h2>
              <button onClick={() => setModalOpen(false)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-600">Nombre del producto / servicio *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Ej. Servicio de Consultoría / Producto Principal"
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Código SKU</label>
                <input
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  placeholder="Ej. SRV-001"
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Categoría (escribe o elige)</label>
                <input
                  list="catalog-category-suggestions"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  placeholder="Ej. Servicios, Consultoría..."
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl bg-white"
                />
                <datalist id="catalog-category-suggestions">
                  {categorySuggestions.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Precio Unitario ({currSymbol}) *</label>
                <input
                  type="number"
                  required
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Costo interno ({currSymbol})</label>
                <input
                  type="number"
                  value={form.cost}
                  onChange={(e) => setForm({ ...form, cost: Number(e.target.value) })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Precio Mayoreo ({currSymbol}, opcional)</label>
                <input
                  type="number"
                  value={form.wholesalePrice}
                  onChange={(e) => setForm({ ...form, wholesalePrice: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Cantidad mínima mayoreo</label>
                <input
                  type="number"
                  value={form.wholesaleMinQty}
                  onChange={(e) => setForm({ ...form, wholesaleMinQty: Number(e.target.value) })}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-600">
                  Especificaciones (aparecen en la Proforma PDF y las usa el Agente IA)
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Ej. Detalles, alcances, materiales o condiciones incluidas..."
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm border border-slate-200 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold bg-[#0070C0] text-white rounded-xl hover:bg-[#005a9e]"
                >
                  Guardar Producto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import Modal (Website URL / Excel-CSV / PDF) */}
      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Importar Catálogo de tu Empresa</h2>
                <p className="text-xs text-slate-500">
                  Conecta la página web, inventario en Excel/CSV o catálogo PDF de esta empresa. El Agente IA 24/7 los usará de inmediato.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs font-bold">
              <button
                type="button"
                onClick={() => setImportTab("url")}
                className={`py-2 px-3 rounded-xl border inline-flex items-center justify-center gap-1.5 ${
                  importTab === "url"
                    ? "bg-[#22115d] text-white border-[#22115d]"
                    : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                }`}
              >
                <Globe className="w-4 h-4" /> Página Web
              </button>
              <button
                type="button"
                onClick={() => setImportTab("excel")}
                className={`py-2 px-3 rounded-xl border inline-flex items-center justify-center gap-1.5 ${
                  importTab === "excel"
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                }`}
              >
                <FileSpreadsheet className="w-4 h-4" /> Excel / CSV
              </button>
              <button
                type="button"
                onClick={() => setImportTab("pdf")}
                className={`py-2 px-3 rounded-xl border inline-flex items-center justify-center gap-1.5 ${
                  importTab === "pdf"
                    ? "bg-[#0070C0] text-white border-[#0070C0]"
                    : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                }`}
              >
                <FileText className="w-4 h-4" /> Catálogo PDF
              </button>
            </div>

            {importTab === "url" && (
              <form onSubmit={handleImportUrl} className="space-y-3 text-xs">
                <p className="text-slate-600">
                  Pega la dirección web de tu empresa o tienda online (<strong>Shopify, WooCommerce o cualquier sitio web de servicios/productos</strong>). Extraeremos los productos y además guardaremos la info en el cerebro del Agente IA.
                </p>
                <input
                  type="url"
                  required
                  value={importUrl}
                  onChange={(e) => setImportUrl(e.target.value)}
                  placeholder="https://tuempresa.com/servicios o https://tutienda.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl"
                />
                <button
                  type="submit"
                  disabled={importing}
                  className="w-full py-2.5 px-4 bg-[#22115d] hover:bg-indigo-900 text-white font-bold rounded-xl disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  {importing ? "Leyendo página web e importando..." : "Leer página web e importar catálogo"}
                </button>
              </form>
            )}

            {importTab === "excel" && (
              <div className="space-y-3 text-xs">
                <p className="text-slate-600">
                  Sube tu archivo de inventario en <strong>Excel (<code>.xlsx</code>) o CSV (<code>.csv</code>)</strong> con columnas como <code>Nombre</code>, <code>Categoria</code>, <code>Precio</code>, <code>SKU</code>, <code>Stock</code> y <code>Descripcion</code>.
                </p>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={downloadCsvTemplate}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                  >
                    <Download className="w-3.5 h-3.5" /> Descargar plantilla CSV de ejemplo
                  </button>
                </div>
                <label className="flex flex-col items-center justify-center gap-2 px-4 py-6 border-2 border-dashed border-emerald-300 rounded-2xl bg-emerald-50/50 hover:bg-emerald-50 cursor-pointer text-emerald-900 font-bold">
                  <FileSpreadsheet className="w-6 h-6 text-emerald-600" />
                  <span>{importing ? "Importando archivo..." : "Haz clic para seleccionar tu Excel (.xlsx) o CSV"}</span>
                  <input
                    type="file"
                    accept=".xlsx,.csv,.tsv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    disabled={importing}
                    className="hidden"
                    onChange={handleImportSpreadsheet}
                  />
                </label>
              </div>
            )}

            {importTab === "pdf" && (
              <div className="space-y-4 text-xs">
                <p className="text-slate-600">
                  Sube un <strong>catálogo, portafolio de servicios o lista de precios en PDF (hasta 25 MB)</strong>. Si el PDF es pesado, el sistema lo divide automáticamente en bloques de páginas para procesarlo completo sin límite.
                </p>
                <label className="flex flex-col items-center justify-center gap-2 px-4 py-5 border-2 border-dashed border-sky-300 rounded-2xl bg-sky-50/50 hover:bg-sky-50 cursor-pointer text-[#0070C0] font-bold text-center">
                  <FileText className="w-6 h-6 text-[#0070C0]" />
                  <span>
                    {importing
                      ? importProgress || "Extrayendo productos del PDF con IA..."
                      : "Haz clic para subir tu catálogo PDF (.pdf · hasta 25 MB)"}
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    disabled={importing}
                    className="hidden"
                    onChange={handleImportPdf}
                  />
                </label>

                <div className="pt-3 border-t border-slate-200 space-y-2">
                  <div className="font-bold text-slate-700">
                    O pega el enlace público de tu PDF (Google Drive o Web · hasta 25 MB)
                  </div>
                  <form onSubmit={handleImportPdfUrl} className="flex gap-2">
                    <input
                      type="url"
                      value={importPdfUrl}
                      onChange={(e) => setImportPdfUrl(e.target.value)}
                      placeholder="https://drive.google.com/file/d/... o https://tuempresa.com/catalogo.pdf"
                      className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-xl"
                    />
                    <button
                      type="submit"
                      disabled={importing || !importPdfUrl.trim()}
                      className="px-3.5 py-2 bg-[#0070C0] hover:bg-[#005a9e] text-white font-bold rounded-xl disabled:opacity-50 shrink-0"
                    >
                      Leer PDF
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {showPhotoLookup && <ShoeVisionModal open={visionOpen} onClose={() => setVisionOpen(false)} />}
    </div>
  );
}
