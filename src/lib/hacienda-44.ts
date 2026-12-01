import forge from "node-forge";
import * as xades from "xadesjs";
import { DOMParser, XMLSerializer, DOMImplementation } from "@xmldom/xmldom";
import xpath from "xpath";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { FiscalConfig, FiscalDocument } from "@prisma/client";

export const SIGNATURE_POLICY_URL =
  "https://cdn.comprobanteselectronicos.go.cr/xml-schemas/Resoluci%C3%B3n_General_sobre_disposiciones_t%C3%A9cnicas_comprobantes_electr%C3%B3nicos_para_efectos_tributarios.pdf";
export const SIGNATURE_POLICY_SHA256 = "DWxin1xWOeI8OuWQXazh4VjLWAaCLAA954em7DMh0h8=";

export const HACIENDA_ENDPOINTS = {
  sandbox: {
    tokenUrl: "https://idp.comprobanteselectronicos.go.cr/auth/realms/rut-stag/protocol/openid-connect/token",
    clientId: "api-stag",
    recepcionUrl: "https://api-sandbox.comprobanteselectronicos.go.cr/recepcion/v1/recepcion",
    label: "Pruebas (Sandbox)",
  },
  production: {
    tokenUrl: "https://idp.comprobanteselectronicos.go.cr/auth/realms/rut/protocol/openid-connect/token",
    clientId: "api-prod",
    recepcionUrl: "https://api.comprobanteselectronicos.go.cr/recepcion/v1/recepcion",
    label: "Producción",
  },
} as const;

export type FiscalEnvironment = "sandbox" | "production";
export type FiscalDocType = "01" | "04" | "03";

export interface FiscalLineInput {
  cabys: string;
  code?: string;
  detail: string;
  qty: number;
  unitMeasure?: string;
  unitPrice: number;
  discountPercent?: number;
  taxRate: number; // 0 | 1 | 2 | 4 | 8 | 13
  isService?: boolean;
}

const IVA_RATE_CODE: Record<number, string> = {
  0: "01",
  1: "02",
  2: "03",
  4: "04",
  8: "07",
  13: "08",
};

const DOC_ROOT_BY_TYPE: Record<FiscalDocType, { root: string; ns: string; label: string }> = {
  "01": {
    root: "FacturaElectronica",
    ns: "https://cdn.comprobanteselectronicos.go.cr/xml-schemas/v4.4/facturaElectronica",
    label: "Factura Electrónica",
  },
  "04": {
    root: "TiqueteElectronico",
    ns: "https://cdn.comprobanteselectronicos.go.cr/xml-schemas/v4.4/tiqueteElectronico",
    label: "Tiquete Electrónico",
  },
  "03": {
    root: "NotaCreditoElectronica",
    ns: "https://cdn.comprobanteselectronicos.go.cr/xml-schemas/v4.4/notaCreditoElectronica",
    label: "Nota de Crédito Electrónica",
  },
};

function bytesFromBinary(binary: string): Uint8Array {
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function toBase64(data: Uint8Array): string {
  let text = "";
  for (let i = 0; i < data.length; i++) text += String.fromCharCode(data[i]);
  return btoa(text);
}

function fromBase64(b64: string): Uint8Array {
  return bytesFromBinary(atob(b64));
}

function escapeXml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (c) => {
    const map: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&apos;",
    };
    return map[c] || c;
  });
}

function toLatin1Safe(text: string): string {
  return String(text || "")
    .replace(/₡/g, "CRC ")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
}

// ==================== AES-256-GCM VAULT ====================
async function getVaultCryptoKey(): Promise<CryptoKey> {
  const rawEnv = (process.env.FISCAL_VAULT_KEY_V1 || "").trim();
  let rawBytes: Uint8Array;
  if (/^[A-Za-z0-9+/]{43}=$/.test(rawEnv)) {
    rawBytes = fromBase64(rawEnv);
  } else {
    const seed = process.env.SESSION_SECRET || process.env.CRM_AUTH_SECRET || "impulsa-crm-fiscal-vault-key";
    const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(seed));
    rawBytes = new Uint8Array(digest);
  }
  const copy = new Uint8Array(rawBytes.length);
  copy.set(rawBytes);
  return globalThis.crypto.subtle.importKey("raw", copy.buffer as ArrayBuffer, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function sealFiscalSecret(
  payload: Record<string, string>,
  workspaceId: string,
  environment: string,
  purpose: "certificate" | "api-credentials"
): Promise<string> {
  const key = await getVaultCryptoKey();
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const aad = new TextEncoder().encode(`impulsa-fe:${workspaceId}:${environment}:${purpose}`);
  const plain = new TextEncoder().encode(JSON.stringify(payload));
  const encrypted = await globalThis.crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv.buffer as ArrayBuffer, additionalData: aad.buffer as ArrayBuffer, tagLength: 128 },
    key,
    plain.buffer as ArrayBuffer
  );
  return JSON.stringify({
    v: 1,
    iv: toBase64(iv),
    ct: toBase64(new Uint8Array(encrypted)),
  });
}

export async function openFiscalSecret<T extends Record<string, string>>(
  vaultJson: string,
  workspaceId: string,
  environment: string,
  purpose: "certificate" | "api-credentials"
): Promise<T> {
  const parsed = JSON.parse(vaultJson || "{}") as { v?: number; iv?: string; ct?: string };
  if (!parsed.iv || !parsed.ct) throw new Error("Credencial o certificado no configurado.");
  const key = await getVaultCryptoKey();
  const iv = fromBase64(parsed.iv);
  const ct = fromBase64(parsed.ct);
  const aad = new TextEncoder().encode(`impulsa-fe:${workspaceId}:${environment}:${purpose}`);
  const clear = await globalThis.crypto.subtle.decrypt(
    { name: "AES-GCM", iv: iv.buffer as ArrayBuffer, additionalData: aad.buffer as ArrayBuffer, tagLength: 128 },
    key,
    ct.buffer as ArrayBuffer
  );
  return JSON.parse(new TextDecoder().decode(clear)) as T;
}

// ==================== .P12 INSPECTOR & XAdES-EPES SIGNER ====================
export function inspectP12Certificate(certificateBase64: string, pin: string) {
  const der = atob(certificateBase64.trim());
  const p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(der), true, pin);
  const certBags = p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] || [];
  const keyBags = [
    ...(p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[forge.pki.oids.pkcs8ShroudedKeyBag] || []),
    ...(p12.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag] || []),
  ];
  const keys = keyBags.map((b) => b.key as forge.pki.rsa.PrivateKey | undefined).filter((k): k is forge.pki.rsa.PrivateKey => Boolean(k));
  const certs = certBags.map((b) => b.cert).filter((c): c is forge.pki.Certificate => Boolean(c));
  const cert = certs.find((c) => {
    const pub = c.publicKey as forge.pki.rsa.PublicKey;
    return keys.some((k) => k.n?.compareTo(pub.n) === 0 && k.e?.compareTo(pub.e) === 0);
  });
  const key = cert
    ? keys.find((k) => {
        const pub = cert.publicKey as forge.pki.rsa.PublicKey;
        return k.n.compareTo(pub.n) === 0 && k.e.compareTo(pub.e) === 0;
      })
    : undefined;
  if (!cert || !key) throw new Error("El archivo .p12 no contiene un par certificado/llave privada válido.");

  const cn = cert.subject.getField("CN")?.value || cert.subject.getField("O")?.value || "Certificado ATV";
  const certDer = forge.asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes();
  const md = forge.md.sha256.create();
  md.update(certDer);
  const fingerprint = md.digest().toHex();

  return {
    subject: String(cn),
    validTo: cert.validity.notAfter.toISOString(),
    fingerprint,
    cert,
    key,
    certDer,
  };
}

export async function signHacienda44Xml(
  certificateBase64: string,
  pin: string,
  xml: string,
  now = new Date()
): Promise<{ xml: string; fingerprint: string }> {
  const xadesAny = xades as unknown as {
    setNodeDependencies?: (deps: unknown) => void;
    Application?: { setEngine: (name: string, crypto: Crypto) => void };
    Parse: (xml: string) => unknown;
    SignedXml: new () => {
      Sign: (alg: unknown, key: CryptoKey, doc: unknown, options: unknown) => Promise<unknown>;
      toString: () => string;
    };
  };
  xadesAny.setNodeDependencies?.({ DOMParser, XMLSerializer, DOMImplementation, xpath });
  xadesAny.Application?.setEngine("NodeJS", globalThis.crypto);

  const info = inspectP12Certificate(certificateBase64, pin);
  const pkiAny = forge.pki as unknown as {
    wrapRsaPrivateKey: (asn1: unknown) => forge.asn1.Asn1;
    privateKeyToAsn1: (key: forge.pki.rsa.PrivateKey) => unknown;
  };
  const pkcs8 = bytesFromBinary(
    forge.asn1.toDer(pkiAny.wrapRsaPrivateKey(pkiAny.privateKeyToAsn1(info.key))).getBytes()
  );
  const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
  const privateKey = await globalThis.crypto.subtle.importKey(
    "pkcs8",
    pkcs8.buffer as ArrayBuffer,
    algorithm,
    false,
    ["sign"]
  );
  pkcs8.fill(0);

  const certB64 = btoa(info.certDer);
  const doc = xadesAny.Parse(xml);
  const signer = new xadesAny.SignedXml();
  await signer.Sign(
    { name: algorithm.name },
    privateKey,
    doc,
    {
      x509: [certB64],
      signingCertificate: { certificate: certB64, digestAlgorithm: "SHA-256" },
      signingTime: { value: now },
      references: [{ uri: "", hash: "SHA-256", transforms: ["enveloped", "exc-c14n"] }],
      policy: {
        identifier: { value: SIGNATURE_POLICY_URL },
        hash: "SHA-256",
        digestValue: SIGNATURE_POLICY_SHA256,
      },
    }
  );

  return { xml: signer.toString(), fingerprint: info.fingerprint };
}

// ==================== HACIENDA v4.4 XML BUILDER ====================
export function buildHacienda44Xml(params: {
  config: FiscalConfig;
  docType: FiscalDocType;
  sequenceNumber: number;
  recipient: {
    name: string;
    idType: string;
    legalId: string;
    email?: string;
    activity?: string;
  };
  saleCondition: "01" | "02";
  creditDays?: number;
  paymentMethod: string;
  currency: "CRC" | "USD";
  exchangeRate?: number;
  lines: FiscalLineInput[];
  referenceClave?: string;
  referenceReason?: string;
  now?: Date;
}) {
  const { config, docType, sequenceNumber, recipient, saleCondition, paymentMethod, currency, lines } = params;
  const now = params.now || new Date();
  const crIso = new Date(now.getTime() - 6 * 3600000).toISOString();
  const issueDate = crIso.slice(0, 19) + "-06:00";

  const cleanIssuerId = config.issuerLegalId.replace(/\D/g, "");
  if (!cleanIssuerId) throw new Error("Configura la cédula del emisor en Facturación CR 4.4.");
  const paddedIssuerId = cleanIssuerId.padStart(12, "0").slice(-12);

  const branch = (config.branch || "001").padStart(3, "0").slice(-3);
  const terminal = (config.terminal || "00001").padStart(5, "0").slice(-5);
  const consecutive = `${branch}${terminal}${docType}${String(sequenceNumber).padStart(10, "0")}`;
  const security = String(Math.floor(10000000 + Math.random() * 89999999));
  const clave = `506${crIso.slice(8, 10)}${crIso.slice(5, 7)}${crIso.slice(2, 4)}${paddedIssuerId}${consecutive}1${security}`;

  const docMeta = DOC_ROOT_BY_TYPE[docType];
  const tag = (name: string, val: unknown) => `<${name}>${escapeXml(val)}</${name}>`;

  let totalServGrav = 0;
  let totalServExento = 0;
  let totalMercGrav = 0;
  let totalMercExento = 0;
  let totalDiscounts = 0;
  let totalTax = 0;

  const linesXml = lines
    .map((l, idx) => {
      const qty = Math.max(0.001, Number(l.qty) || 1);
      const unitPrice = Math.max(0, Number(l.unitPrice) || 0);
      const discPct = Math.max(0, Math.min(99.99, Number(l.discountPercent) || 0));
      const taxRate = IVA_RATE_CODE[Number(l.taxRate)] !== undefined ? Number(l.taxRate) : 13;
      const ivaCode = IVA_RATE_CODE[taxRate] || "08";
      const gross = Number((qty * unitPrice).toFixed(5));
      const discAmt = Number(((gross * discPct) / 100).toFixed(5));
      const net = Number((gross - discAmt).toFixed(5));
      const taxAmt = Number(((net * taxRate) / 100).toFixed(5));
      const lineTotal = Number((net + taxAmt).toFixed(5));

      if (l.isService) {
        if (taxRate > 0) totalServGrav += gross;
        else totalServExento += gross;
      } else {
        if (taxRate > 0) totalMercGrav += gross;
        else totalMercExento += gross;
      }
      totalDiscounts += discAmt;
      totalTax += taxAmt;

      const cabys = (l.cabys || config.defaultCabys || "2949001019900").replace(/\D/g, "").padStart(13, "0").slice(0, 13);
      return (
        "<LineaDetalle>" +
        tag("NumeroLinea", idx + 1) +
        tag("CodigoCABYS", cabys) +
        (l.code ? `<CodigoComercial>${tag("Tipo", "04")}${tag("Codigo", l.code.slice(0, 20))}</CodigoComercial>` : "") +
        tag("Cantidad", qty) +
        tag("UnidadMedida", l.unitMeasure || (l.isService ? "Sp" : "Unid")) +
        tag("Detalle", String(l.detail || "Producto / Servicio").slice(0, 200)) +
        tag("PrecioUnitario", unitPrice.toFixed(5)) +
        tag("MontoTotal", gross.toFixed(5)) +
        (discAmt > 0
          ? `<Descuento>${tag("MontoDescuento", discAmt.toFixed(5))}${tag("CodigoDescuento", "07")}${tag("NaturalezaDescuento", "Descuento comercial")}</Descuento>`
          : "") +
        tag("SubTotal", net.toFixed(5)) +
        tag("BaseImponible", net.toFixed(5)) +
        `<Impuesto>${tag("Codigo", "01")}${tag("CodigoTarifaIVA", ivaCode)}${tag("Tarifa", taxRate.toFixed(2))}${tag("Monto", taxAmt.toFixed(5))}</Impuesto>` +
        tag("ImpuestoAsumidoEmisorFabrica", "0.00000") +
        tag("ImpuestoNeto", taxAmt.toFixed(5)) +
        tag("MontoTotalLinea", lineTotal.toFixed(5)) +
        "</LineaDetalle>"
      );
    })
    .join("");

  const totalGravado = totalServGrav + totalMercGrav;
  const totalExento = totalServExento + totalMercExento;
  const totalVenta = totalGravado + totalExento;
  const totalVentaNeta = totalVenta - totalDiscounts;
  const totalComprobante = totalVentaNeta + totalTax;
  const exchangeRate = currency === "USD" ? Math.max(1, Number(params.exchangeRate) || 515) : 1;

  const cleanRecId = (recipient.legalId || "").replace(/\D/g, "");
  const includeReceptor = docType !== "04" || cleanRecId.length >= 9;

  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>` +
    `<${docMeta.root} xmlns="${docMeta.ns}">` +
    tag("Clave", clave) +
    tag("ProveedorSistemas", cleanIssuerId) +
    tag("CodigoActividadEmisor", config.issuerActivity || "523202") +
    (includeReceptor && recipient.activity ? tag("CodigoActividadReceptor", recipient.activity) : "") +
    tag("NumeroConsecutivo", consecutive) +
    tag("FechaEmision", issueDate) +
    "<Emisor>" +
    tag("Nombre", config.issuerLegalName || config.issuerCommercial || "Emisor") +
    `<Identificacion>${tag("Tipo", config.issuerIdType || "02")}${tag("Numero", cleanIssuerId)}</Identificacion>` +
    (config.issuerCommercial ? tag("NombreComercial", config.issuerCommercial) : "") +
    `<Ubicacion>${tag("Provincia", config.province || "1")}${tag("Canton", (config.canton || "01").padStart(2, "0"))}${tag("Distrito", (config.district || "01").padStart(2, "0"))}${tag("OtrasSenas", config.directions || "Costa Rica")}</Ubicacion>` +
    tag("CorreoElectronico", config.issuerEmail || "facturacion@empresa.cr") +
    "</Emisor>" +
    (includeReceptor
      ? "<Receptor>" +
        tag("Nombre", recipient.name || "Cliente Contado") +
        (cleanRecId ? `<Identificacion>${tag("Tipo", recipient.idType || (cleanRecId.length === 10 ? "02" : "01"))}${tag("Numero", cleanRecId)}</Identificacion>` : "") +
        (recipient.email ? tag("CorreoElectronico", recipient.email) : "") +
        "</Receptor>"
      : "") +
    tag("CondicionVenta", saleCondition) +
    (saleCondition === "02" ? tag("PlazoCredito", Math.max(1, Number(params.creditDays) || 30)) : "") +
    `<DetalleServicio>${linesXml}</DetalleServicio>` +
    "<ResumenFactura>" +
    `<CodigoTipoMoneda>${tag("CodigoMoneda", currency)}${tag("TipoCambio", exchangeRate.toFixed(5))}</CodigoTipoMoneda>` +
    tag("TotalServiciosGravados", totalServGrav.toFixed(5)) +
    tag("TotalServiciosExentos", totalServExento.toFixed(5)) +
    tag("TotalMercanciasGravadas", totalMercGrav.toFixed(5)) +
    tag("TotalMercanciasExentas", totalMercExento.toFixed(5)) +
    tag("TotalGravado", totalGravado.toFixed(5)) +
    tag("TotalExento", totalExento.toFixed(5)) +
    tag("TotalVenta", totalVenta.toFixed(5)) +
    tag("TotalDescuentos", totalDiscounts.toFixed(5)) +
    tag("TotalVentaNeta", totalVentaNeta.toFixed(5)) +
    (totalTax > 0
      ? `<TotalDesgloseImpuesto>${tag("Codigo", "01")}${tag("CodigoTarifaIVA", "08")}${tag("TotalMontoImpuesto", totalTax.toFixed(5))}</TotalDesgloseImpuesto>`
      : "") +
    tag("TotalImpuesto", totalTax.toFixed(5)) +
    (saleCondition === "01"
      ? `<MedioPago>${tag("TipoMedioPago", paymentMethod || "06")}${tag("TotalMedioPago", totalComprobante.toFixed(5))}</MedioPago>`
      : "") +
    tag("TotalComprobante", totalComprobante.toFixed(5)) +
    "</ResumenFactura>" +
    (docType === "03" && params.referenceClave
      ? `<InformacionReferencia>${tag("TipoDoc", "01")}${tag("Numero", params.referenceClave)}${tag("FechaEmision", issueDate)}${tag("Codigo", "01")}${tag("Razon", params.referenceReason || "Anulación / ajuste de comprobante")}</InformacionReferencia>`
      : "") +
    `<Otros>${tag("OtroTexto", "Emitido con impulsa CRM · Hacienda CR 4.4")}</Otros>` +
    `</${docMeta.root}>`;

  return {
    xml,
    clave,
    consecutive,
    issueDate,
    subtotal: Number(totalVentaNeta.toFixed(2)),
    discountTotal: Number(totalDiscounts.toFixed(2)),
    taxTotal: Number(totalTax.toFixed(2)),
    total: Number(totalComprobante.toFixed(2)),
  };
}

// ==================== HACIENDA OAUTH2 + RECEPCIÓN + CONSULTA ====================
async function getHaciendaToken(environment: FiscalEnvironment, username: string, password: string): Promise<string> {
  const ep = HACIENDA_ENDPOINTS[environment];
  const r = await fetch(ep.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8", Accept: "application/json" },
    body: new URLSearchParams({
      grant_type: "password",
      client_id: ep.clientId,
      username: username.trim(),
      password,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) {
    throw new Error(
      r.status === 400 || r.status === 401
        ? `Hacienda (${ep.label}) rechazó el usuario o contraseña ATV.`
        : `Error de autenticación en Hacienda (${r.status}).`
    );
  }
  const d = (await r.json()) as { access_token?: string };
  if (!d?.access_token) throw new Error("Hacienda no devolvió un token válido.");
  return d.access_token;
}

export async function testHaciendaAuth(environment: FiscalEnvironment, username: string, password: string) {
  await getHaciendaToken(environment, username, password);
  return { ok: true, message: `✅ Conexión OAuth2 exitosa con Hacienda (${HACIENDA_ENDPOINTS[environment].label}).` };
}

export async function submitToHacienda(params: {
  environment: FiscalEnvironment;
  username: string;
  password: string;
  clave: string;
  issueDate: string;
  issuerIdType: string;
  issuerLegalId: string;
  recipientIdType: string;
  recipientLegalId: string;
  signedXml: string;
}) {
  const ep = HACIENDA_ENDPOINTS[params.environment];
  const token = await getHaciendaToken(params.environment, params.username, params.password);
  const xmlBytes = new TextEncoder().encode(params.signedXml);
  const xmlB64 = toBase64(xmlBytes);

  const cleanRecId = params.recipientLegalId.replace(/\D/g, "");
  const bodyObj: Record<string, unknown> = {
    clave: params.clave,
    fecha: params.issueDate,
    emisor: {
      tipoIdentificacion: params.issuerIdType || "02",
      numeroIdentificacion: params.issuerLegalId.replace(/\D/g, ""),
    },
    comprobanteXml: xmlB64,
  };
  if (cleanRecId) {
    bodyObj.receptor = {
      tipoIdentificacion: params.recipientIdType || (cleanRecId.length === 10 ? "02" : "01"),
      numeroIdentificacion: cleanRecId,
    };
  }

  const res = await fetch(ep.recepcionUrl, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(bodyObj),
    signal: AbortSignal.timeout(25000),
  });
  const detail = String(res.headers.get("X-Error-Cause") || "").slice(0, 1500);
  const received = res.status === 201 || res.status === 202;
  return {
    httpStatus: res.status,
    state: received ? "recibido" : res.status >= 500 ? "error" : "rechazado",
    detail,
  };
}

export async function queryHaciendaStatus(params: {
  environment: FiscalEnvironment;
  username: string;
  password: string;
  clave: string;
}) {
  const ep = HACIENDA_ENDPOINTS[params.environment];
  const token = await getHaciendaToken(params.environment, params.username, params.password);
  const res = await fetch(`${ep.recepcionUrl}/${params.clave}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  if (res.status === 404) {
    return { found: false as const, state: "recibido", replyXml: "", detail: "Aún en cola de Hacienda. Consulta de nuevo en unos segundos." };
  }
  if (!res.ok) throw new Error(`Error consultando estado en Hacienda (${res.status}).`);
  const d = (await res.json()) as { "ind-estado"?: string; "respuesta-xml"?: string };
  let replyXml = "";
  let detail = "";
  if (typeof d["respuesta-xml"] === "string" && d["respuesta-xml"]) {
    replyXml = new TextDecoder("utf-8").decode(fromBase64(d["respuesta-xml"]));
    const m = replyXml.match(/<DetalleMensaje>([\s\S]*?)<\/DetalleMensaje>/i);
    if (m?.[1]) detail = m[1].trim().slice(0, 2000);
  }
  return {
    found: true as const,
    state: String(d["ind-estado"] || "procesando"),
    replyXml,
    detail,
  };
}

// ==================== FISCAL PDF GENERATOR ====================
export async function generateFiscalPdf(docRow: FiscalDocument, config: FiscalConfig): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([612, 792]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const draw = (text: string, x: number, y: number, size = 10, isBold = false, color = rgb(0.1, 0.12, 0.18)) => {
    page.drawText(toLatin1Safe(text), { x, y, size, font: isBold ? bold : font, color });
  };

  const docTitle = DOC_ROOT_BY_TYPE[(docRow.docType as FiscalDocType) || "01"]?.label || "Comprobante Electrónico";
  page.drawRectangle({ x: 36, y: 716, width: 540, height: 48, color: rgb(0.08, 0.04, 0.2) });
  draw(docTitle.toUpperCase(), 48, 742, 13, true, rgb(1, 1, 1));
  draw(
    `${config.issuerCommercial || config.issuerLegalName || "Emisor"} · Céd. ${config.issuerLegalId}`,
    48,
    726,
    9,
    false,
    rgb(0.85, 0.88, 0.96)
  );
  draw(docRow.environment === "production" ? "PRODUCCIÓN CR 4.4" : "PRUEBAS SANDBOX 4.4", 445, 742, 9, true, rgb(0.99, 0.82, 0.35));

  let y = 694;
  draw(`Consecutivo: ${docRow.consecutive}`, 40, y, 10, true);
  draw(`Estado Hacienda: ${docRow.state.toUpperCase()}`, 380, y, 10, true);
  y -= 15;
  draw(`Clave: ${docRow.clave}`, 40, y, 8.5, false);
  y -= 14;
  draw(`Fecha Emisión: ${docRow.issueDate}`, 40, y, 9, false);
  draw(`Moneda: ${docRow.currency}`, 380, y, 9, false);
  y -= 22;

  draw("RECEPTOR:", 40, y, 9, true);
  draw(`${docRow.recipientName} (ID: ${docRow.recipientLegalId || "N/A"})`, 105, y, 9, false);
  y -= 14;
  if (docRow.recipientEmail) {
    draw(`Correo: ${docRow.recipientEmail}`, 105, y, 8.5, false);
    y -= 14;
  }

  y -= 8;
  page.drawLine({ start: { x: 40, y }, end: { x: 572, y }, thickness: 1, color: rgb(0.8, 0.82, 0.88) });
  y -= 16;
  draw("CABYS / Detalle", 40, y, 8.5, true);
  draw("Cant.", 340, y, 8.5, true);
  draw("P. Unit", 390, y, 8.5, true);
  draw("IVA", 460, y, 8.5, true);
  draw("Total", 515, y, 8.5, true);
  y -= 8;
  page.drawLine({ start: { x: 40, y }, end: { x: 572, y }, thickness: 0.5, color: rgb(0.85, 0.87, 0.9) });
  y -= 14;

  let lines: FiscalLineInput[] = [];
  try {
    lines = JSON.parse(docRow.linesJson || "[]");
  } catch {
    lines = [];
  }

  for (const l of lines.slice(0, 22)) {
    const qty = Number(l.qty) || 1;
    const price = Number(l.unitPrice) || 0;
    const rate = Number(l.taxRate) || 0;
    const net = qty * price * (1 - (Number(l.discountPercent) || 0) / 100);
    const totalLine = net * (1 + rate / 100);
    draw(`${l.detail.slice(0, 42)}`, 40, y, 8.5, false);
    draw(String(qty), 342, y, 8.5, false);
    draw(price.toFixed(2), 390, y, 8.5, false);
    draw(`${rate}%`, 462, y, 8.5, false);
    draw(totalLine.toFixed(2), 515, y, 8.5, true);
    y -= 14;
  }

  y -= 10;
  page.drawLine({ start: { x: 360, y }, end: { x: 572, y }, thickness: 1, color: rgb(0.8, 0.82, 0.88) });
  y -= 16;
  draw("Subtotal Neto:", 370, y, 9, false);
  draw(`${docRow.currency} ${docRow.subtotal.toFixed(2)}`, 490, y, 9, true);
  y -= 14;
  draw("Descuentos:", 370, y, 9, false);
  draw(`${docRow.currency} ${docRow.discountTotal.toFixed(2)}`, 490, y, 9, false);
  y -= 14;
  draw("Impuesto IVA:", 370, y, 9, false);
  draw(`${docRow.currency} ${docRow.taxTotal.toFixed(2)}`, 490, y, 9, false);
  y -= 16;
  draw("TOTAL COMPROBANTE:", 370, y, 10, true);
  draw(`${docRow.currency} ${docRow.total.toFixed(2)}`, 490, y, 10, true);

  return pdf.save();
}
