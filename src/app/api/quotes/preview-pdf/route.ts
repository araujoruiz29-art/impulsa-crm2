import { NextRequest, NextResponse } from "next/server";
import { generateProformaPdf } from "@/lib/pdf";
import { getCompanySettings } from "@/lib/prisma";
import { getActiveWorkspaceId } from "@/lib/workspace";

async function buildSamplePdf(override?: Record<string, unknown>) {
  const workspaceId = await getActiveWorkspaceId();
  const saved = await getCompanySettings(workspaceId);

  const merged = override
    ? {
        ...saved,
        ...(override.brandName !== undefined ? { brandName: String(override.brandName) } : {}),
        ...(override.companyName !== undefined ? { companyName: String(override.companyName) } : {}),
        ...(override.taxId !== undefined ? { taxId: String(override.taxId) } : {}),
        ...(override.address !== undefined ? { address: String(override.address) } : {}),
        ...(override.phone !== undefined ? { phone: String(override.phone) } : {}),
        ...(override.whatsapp !== undefined ? { whatsapp: String(override.whatsapp) } : {}),
        ...(override.sinpe !== undefined ? { sinpe: String(override.sinpe) } : {}),
        ...(override.salesEmail !== undefined ? { salesEmail: String(override.salesEmail) } : {}),
        ...(override.billingEmail !== undefined ? { billingEmail: String(override.billingEmail) } : {}),
        ...(override.footerNote !== undefined ? { footerNote: String(override.footerNote) } : {}),
        ...(override.logoPath !== undefined ? { logoPath: String(override.logoPath) } : {}),
        ...(override.defaultCurrency !== undefined ? { defaultCurrency: String(override.defaultCurrency) } : {}),
        ...(override.defaultTaxMode !== undefined ? { defaultTaxMode: String(override.defaultTaxMode) } : {}),
        ...(override.defaultSeller !== undefined ? { defaultSeller: String(override.defaultSeller) } : {}),
        ...(override.bankAccountsJson !== undefined ? { bankAccountsJson: String(override.bankAccountsJson) } : {}),
      }
    : saved;

  const sampleNumber = Math.max(1, Number(override?.nextQuoteNumber ?? saved.nextQuoteNumber ?? 1001) || 1001);
  const currency = merged.defaultCurrency || "CRC";
  const taxMode = merged.defaultTaxMode || "IVA_INCLUIDO";
  const isUsd = currency === "USD";

  const unit1 = isUsd ? 120 : 45000;
  const unit2 = isUsd ? 85 : 28500;
  const line1Total = unit1 * 2;
  const line2Total = unit2 * 1;
  const gross = line1Total + line2Total;

  let subtotal = gross;
  let taxAmount = 0;
  let total = gross;
  if (taxMode === "DESGLOSADO") {
    taxAmount = Math.round(gross * 0.13);
    total = gross + taxAmount;
  } else if (taxMode === "IVA_INCLUIDO") {
    subtotal = Math.round(gross / 1.13);
    taxAmount = gross - subtotal;
    total = gross;
  }

  const pdfBytes = await generateProformaPdf(
    {
      workspaceId,
      number: sampleNumber,
      issueDate: new Date(),
      clientCode: "CLI-001",
      clientCompany: "Empresa Ejemplo S.A.",
      clientContact: "María Fernández",
      clientAddress: "San José, Costa Rica",
      clientPhone: "+506 8888-0000",
      clientEmail: "cliente@ejemplo.com",
      seller: merged.defaultSeller || "Asesor Comercial",
      jobTitle: "Vista previa del machote de proforma",
      paymentTerms: merged.defaultPaymentTerms || "CONTADO",
      validity: merged.defaultValidity || "30 días",
      currency,
      taxMode,
      taxRate: Number(merged.defaultTaxRate ?? 0.13),
      subtotal,
      discountAmount: 0,
      taxAmount,
      total,
      notes: "Documento de muestra generado para validar logotipo, datos fiscales, cuentas bancarias, SINPE y pie de página.",
      items: [
        {
          quantity: 2,
          title: "Servicio / Producto Principal de Muestra",
          description: "Descripción de ejemplo para visualizar tipografía, alineación y formato de columnas.",
          unitPrice: unit1,
          lineTotal: line1Total,
        },
        {
          quantity: 1,
          title: "Implementación y Acompañamiento",
          description: "Incluye configuración inicial y entrega personalizada.",
          unitPrice: unit2,
          lineTotal: line2Total,
        },
      ],
    },
    merged
  );

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="vista-previa-proforma.pdf"',
      "Cache-Control": "no-store",
    },
  });
}

export async function GET() {
  try {
    return await buildSamplePdf();
  } catch (err) {
    console.error("GET /api/quotes/preview-pdf error:", err);
    return NextResponse.json({ error: "No se pudo generar la vista previa del machote PDF." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    return await buildSamplePdf(body);
  } catch (err) {
    console.error("POST /api/quotes/preview-pdf error:", err);
    return NextResponse.json({ error: "No se pudo generar la vista previa del machote PDF." }, { status: 500 });
  }
}
