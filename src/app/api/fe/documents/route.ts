import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOwnerOrAdmin } from "@/lib/workspace";
import {
  buildHacienda44Xml,
  generateFiscalPdf,
  openFiscalSecret,
  queryHaciendaStatus,
  signHacienda44Xml,
  submitToHacienda,
  type FiscalDocType,
  type FiscalEnvironment,
  type FiscalLineInput,
} from "@/lib/hacienda-44";
import { sendCorporateEmail } from "@/lib/email";

export async function GET(req: NextRequest) {
  const guard = await requireOwnerOrAdmin();
  if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });
  const workspaceId = guard.workspaceId;

  const id = (req.nextUrl.searchParams.get("id") || "").trim();
  const format = (req.nextUrl.searchParams.get("format") || "").trim();

  if (id && format) {
    const doc = await prisma.fiscalDocument.findFirst({ where: { id, workspaceId } });
    if (!doc) return NextResponse.json({ error: "Comprobante no encontrado." }, { status: 404 });

    if (format === "xml") {
      return new NextResponse(doc.signedXml, {
        status: 200,
        headers: {
          "Content-Type": "application/xml; charset=utf-8",
          "Content-Disposition": `attachment; filename="${doc.clave}.xml"`,
        },
      });
    }
    if (format === "reply") {
      if (!doc.haciendaReplyXml) return NextResponse.json({ error: "Aún no hay respuesta XML de Hacienda." }, { status: 404 });
      return new NextResponse(doc.haciendaReplyXml, {
        status: 200,
        headers: {
          "Content-Type": "application/xml; charset=utf-8",
          "Content-Disposition": `attachment; filename="${doc.clave}_respuesta.xml"`,
        },
      });
    }
    if (format === "pdf") {
      const cfg = await prisma.fiscalConfig.findUnique({ where: { id: workspaceId } });
      if (!cfg) return NextResponse.json({ error: "Falta configuración fiscal." }, { status: 400 });
      const pdfBytes = await generateFiscalPdf(doc, cfg);
      return new NextResponse(Buffer.from(pdfBytes), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `inline; filename="${doc.consecutive}.pdf"`,
        },
      });
    }
  }

  const documents = await prisma.fiscalDocument.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "desc" },
    take: 80,
    select: {
      id: true,
      environment: true,
      docType: true,
      clave: true,
      consecutive: true,
      issueDate: true,
      quoteId: true,
      recipientName: true,
      recipientLegalId: true,
      recipientEmail: true,
      saleCondition: true,
      currency: true,
      total: true,
      state: true,
      haciendaDetail: true,
      haciendaReplyXml: true,
      createdAt: true,
    },
  });

  return NextResponse.json({
    ok: true,
    documents: documents.map((d) => ({
      ...d,
      hasReply: Boolean(d.haciendaReplyXml),
      haciendaReplyXml: undefined,
    })),
  });
}

export async function POST(req: NextRequest) {
  try {
    const guard = await requireOwnerOrAdmin();
    if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });
    const workspaceId = guard.workspaceId;
    const body = await req.json();

    const cfg = await prisma.fiscalConfig.findUnique({ where: { id: workspaceId } });
    if (!cfg || !cfg.issuerLegalId) {
      return NextResponse.json(
        { error: "Completa primero la pestaña «Configuración Emisor, .p12 y ATV»." },
        { status: 400 }
      );
    }
    if (!cfg.certVaultJson || !cfg.atvVaultJson) {
      return NextResponse.json(
        { error: "Debes cargar tu llave criptográfica (.p12) y credenciales ATV antes de emitir." },
        { status: 400 }
      );
    }

    const docType: FiscalDocType = ["01", "04", "03"].includes(String(body.docType)) ? body.docType : "01";
    const lines = Array.isArray(body.lines) ? (body.lines as FiscalLineInput[]) : [];
    if (lines.length === 0) {
      return NextResponse.json({ error: "Agrega al menos una línea de producto o servicio." }, { status: 400 });
    }

    const env: FiscalEnvironment = cfg.environment === "production" ? "production" : "sandbox";
    const seqNum =
      docType === "04" ? cfg.nextTeNumber : docType === "03" ? cfg.nextNcNumber : cfg.nextFeNumber;

    const built = buildHacienda44Xml({
      config: cfg,
      docType,
      sequenceNumber: seqNum,
      recipient: {
        name: String(body.recipientName || "Cliente Contado").trim(),
        idType: String(body.recipientIdType || "01"),
        legalId: String(body.recipientLegalId || "").replace(/\D/g, ""),
        email: String(body.recipientEmail || "").trim(),
        activity: String(body.recipientActivity || "").trim(),
      },
      saleCondition: body.saleCondition === "02" ? "02" : "01",
      creditDays: Number(body.creditDays) || 30,
      paymentMethod: String(body.paymentMethod || "06"),
      currency: body.currency === "USD" ? "USD" : "CRC",
      exchangeRate: Number(body.exchangeRate) || 515,
      lines,
      referenceClave: typeof body.referenceClave === "string" ? body.referenceClave.trim() : undefined,
      referenceReason: typeof body.referenceReason === "string" ? body.referenceReason.trim() : undefined,
    });

    const certSecret = await openFiscalSecret<{ certificateBase64: string; pin: string }>(
      cfg.certVaultJson,
      workspaceId,
      env,
      "certificate"
    );
    const signed = await signHacienda44Xml(certSecret.certificateBase64, certSecret.pin, built.xml);

    const atvSecret = await openFiscalSecret<{ username: string; password: string }>(
      cfg.atvVaultJson,
      workspaceId,
      env,
      "api-credentials"
    );

    const submission = await submitToHacienda({
      environment: env,
      username: atvSecret.username,
      password: atvSecret.password,
      clave: built.clave,
      issueDate: built.issueDate,
      issuerIdType: cfg.issuerIdType,
      issuerLegalId: cfg.issuerLegalId,
      recipientIdType: String(body.recipientIdType || "01"),
      recipientLegalId: String(body.recipientLegalId || ""),
      signedXml: signed.xml,
    });

    const created = await prisma.fiscalDocument.create({
      data: {
        workspaceId,
        environment: env,
        docType,
        clave: built.clave,
        consecutive: built.consecutive,
        issueDate: built.issueDate,
        quoteId: typeof body.quoteId === "string" && body.quoteId ? body.quoteId : null,
        referenceClave: typeof body.referenceClave === "string" ? body.referenceClave.trim() : "",
        referenceReason: typeof body.referenceReason === "string" ? body.referenceReason.trim() : "",
        recipientName: String(body.recipientName || "Cliente Contado").trim(),
        recipientIdType: String(body.recipientIdType || "01"),
        recipientLegalId: String(body.recipientLegalId || "").replace(/\D/g, ""),
        recipientEmail: String(body.recipientEmail || "").trim(),
        recipientActivity: String(body.recipientActivity || "").trim(),
        saleCondition: body.saleCondition === "02" ? "02" : "01",
        creditDays: body.saleCondition === "02" ? Number(body.creditDays) || 30 : 0,
        paymentMethod: String(body.paymentMethod || "06"),
        currency: body.currency === "USD" ? "USD" : "CRC",
        exchangeRate: body.currency === "USD" ? Number(body.exchangeRate) || 515 : 1,
        subtotal: built.subtotal,
        discountTotal: built.discountTotal,
        taxTotal: built.taxTotal,
        total: built.total,
        linesJson: JSON.stringify(lines),
        state: submission.state,
        httpStatus: submission.httpStatus,
        haciendaDetail: submission.detail,
        signedXml: signed.xml,
        createdBy: guard.session.email,
      },
    });

    // Advance workspace consecutive
    await prisma.fiscalConfig.update({
      where: { id: workspaceId },
      data:
        docType === "04"
          ? { nextTeNumber: seqNum + 1 }
          : docType === "03"
          ? { nextNcNumber: seqNum + 1 }
          : { nextFeNumber: seqNum + 1 },
    });

    // Link back to Quote if emitted from a proforma
    if (created.quoteId) {
      await prisma.quote.updateMany({
        where: { id: created.quoteId, workspaceId },
        data: {
          feNumber: created.consecutive,
          feKey: created.clave,
          feStatus: created.state.toUpperCase(),
        },
      });
    }

    return NextResponse.json(
      {
        ok: true,
        document: created,
        message: `🧾 Comprobante ${created.consecutive} firmado y enviado a Hacienda (${created.state.toUpperCase()}).`,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("FE emit POST error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error emitiendo comprobante electrónico." },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const guard = await requireOwnerOrAdmin();
    if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });
    const workspaceId = guard.workspaceId;
    const body = await req.json();
    const id = String(body.id || "").trim();
    const action = String(body.action || "consult");

    const doc = await prisma.fiscalDocument.findFirst({ where: { id, workspaceId } });
    if (!doc) return NextResponse.json({ error: "Comprobante no encontrado." }, { status: 404 });
    const cfg = await prisma.fiscalConfig.findUnique({ where: { id: workspaceId } });
    if (!cfg) return NextResponse.json({ error: "Configuración fiscal no encontrada." }, { status: 400 });

    if (action === "email") {
      const to = String(body.toEmail || doc.recipientEmail || "").trim();
      if (!to) return NextResponse.json({ error: "El comprobante no tiene correo del receptor." }, { status: 400 });
      const pdfBytes = await generateFiscalPdf(doc, cfg);
      const attachments: Array<{ filename: string; content: Buffer; contentType: string }> = [
        { filename: `${doc.consecutive}.pdf`, content: Buffer.from(pdfBytes), contentType: "application/pdf" },
        { filename: `${doc.clave}.xml`, content: Buffer.from(doc.signedXml, "utf8"), contentType: "application/xml" },
      ];
      if (doc.haciendaReplyXml) {
        attachments.push({
          filename: `${doc.clave}_respuesta.xml`,
          content: Buffer.from(doc.haciendaReplyXml, "utf8"),
          contentType: "application/xml",
        });
      }
      const mail = await sendCorporateEmail({
        workspaceId,
        to,
        subject: `🧾 Comprobante Electrónico ${doc.consecutive} — ${cfg.issuerCommercial || cfg.issuerLegalName}`,
        text: `Adjuntamos tu comprobante electrónico oficial Hacienda CR 4.4.\nClave: ${doc.clave}\nConsecutivo: ${doc.consecutive}\nTotal: ${doc.currency} ${doc.total.toFixed(2)}\nEstado: ${doc.state.toUpperCase()}`,
        attachments,
      });
      if (mail.simulated) {
        return NextResponse.json({ error: "Configura tu correo SMTP para enviar comprobantes por email." }, { status: 400 });
      }
      return NextResponse.json({ ok: true, message: `✅ Comprobante ${doc.consecutive} enviado a ${to}.` });
    }

    // Consult status in Hacienda
    const env: FiscalEnvironment = doc.environment === "production" ? "production" : "sandbox";
    const atvSecret = await openFiscalSecret<{ username: string; password: string }>(
      cfg.atvVaultJson,
      workspaceId,
      env,
      "api-credentials"
    );
    const result = await queryHaciendaStatus({
      environment: env,
      username: atvSecret.username,
      password: atvSecret.password,
      clave: doc.clave,
    });

    const updated = await prisma.fiscalDocument.update({
      where: { id: doc.id },
      data: {
        state: result.state,
        ...(result.replyXml ? { haciendaReplyXml: result.replyXml } : {}),
        ...(result.detail ? { haciendaDetail: result.detail } : {}),
      },
    });

    if (updated.quoteId) {
      await prisma.quote.updateMany({
        where: { id: updated.quoteId, workspaceId },
        data: { feStatus: updated.state.toUpperCase() },
      });
    }

    return NextResponse.json({
      ok: true,
      document: updated,
      message: `Estado en Hacienda: ${updated.state.toUpperCase()}${updated.haciendaDetail ? ` · ${updated.haciendaDetail}` : ""}`,
    });
  } catch (err) {
    console.error("FE PATCH error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error consultando Hacienda." },
      { status: 400 }
    );
  }
}
