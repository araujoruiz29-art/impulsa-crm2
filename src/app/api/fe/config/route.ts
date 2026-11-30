import { NextRequest, NextResponse } from "next/server";
import { prisma, getCompanySettings } from "@/lib/prisma";
import { requireOwnerOrAdmin } from "@/lib/workspace";
import {
  inspectP12Certificate,
  openFiscalSecret,
  sealFiscalSecret,
  testHaciendaAuth,
  type FiscalEnvironment,
} from "@/lib/hacienda-44";

export async function GET() {
  const guard = await requireOwnerOrAdmin();
  if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });
  const workspaceId = guard.workspaceId;

  const [company, cfg] = await Promise.all([
    getCompanySettings(workspaceId),
    prisma.fiscalConfig.findUnique({ where: { id: workspaceId } }),
  ]);

  return NextResponse.json({
    ok: true,
    config: {
      id: workspaceId,
      environment: cfg?.environment || "sandbox",
      issuerIdType: cfg?.issuerIdType || "02",
      issuerLegalId: cfg?.issuerLegalId || company.legalId.replace(/\D/g, "") || "",
      issuerLegalName: cfg?.issuerLegalName || company.companyName || company.brandName,
      issuerCommercial: cfg?.issuerCommercial || company.brandName,
      issuerActivity: cfg?.issuerActivity || "",
      issuerEmail: cfg?.issuerEmail || company.billingEmail || company.email || "",
      issuerPhone: cfg?.issuerPhone || company.phone || "",
      province: cfg?.province || "1",
      canton: cfg?.canton || "01",
      district: cfg?.district || "01",
      directions: cfg?.directions || company.address || "",
      branch: cfg?.branch || "001",
      terminal: cfg?.terminal || "00001",
      nextFeNumber: cfg?.nextFeNumber ?? 1,
      nextTeNumber: cfg?.nextTeNumber ?? 1,
      nextNcNumber: cfg?.nextNcNumber ?? 1,
      defaultCabys: cfg?.defaultCabys || "",
      hasCert: Boolean(cfg?.certVaultJson),
      certSubject: cfg?.certSubject || "",
      certValidTo: cfg?.certValidTo || "",
      hasAtv: Boolean(cfg?.atvVaultJson),
      atvUsernameHint: cfg?.atvUsernameHint || "",
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const guard = await requireOwnerOrAdmin();
    if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });
    const workspaceId = guard.workspaceId;
    const body = await req.json();
    const env: FiscalEnvironment = body.environment === "production" ? "production" : "sandbox";

    // Test OAuth2 connection against Hacienda
    if (body.action === "test_auth") {
      let username = String(body.atvUsername || "").trim();
      let password = String(body.atvPassword || "");
      if (!username || !password) {
        const existing = await prisma.fiscalConfig.findUnique({ where: { id: workspaceId } });
        if (!existing?.atvVaultJson) {
          return NextResponse.json({ error: "Ingresa tu usuario y contraseña ATV para probar." }, { status: 400 });
        }
        const opened = await openFiscalSecret<{ username: string; password: string }>(
          existing.atvVaultJson,
          workspaceId,
          existing.environment || env,
          "api-credentials"
        );
        username = opened.username;
        password = opened.password;
      }
      const res = await testHaciendaAuth(env, username, password);
      return NextResponse.json(res);
    }

    const existing = await prisma.fiscalConfig.findUnique({ where: { id: workspaceId } });

    let certVaultJson = existing?.certVaultJson || "";
    let certSubject = existing?.certSubject || "";
    let certValidTo = existing?.certValidTo || "";
    let certFingerprint = existing?.certFingerprint || "";

    if (typeof body.certificateBase64 === "string" && body.certificateBase64.trim()) {
      const pin = String(body.certPin || "");
      if (!pin) return NextResponse.json({ error: "Ingresa el PIN de la llave criptográfica (.p12)." }, { status: 400 });
      const info = inspectP12Certificate(body.certificateBase64.trim(), pin);
      certVaultJson = await sealFiscalSecret(
        { certificateBase64: body.certificateBase64.trim(), pin },
        workspaceId,
        env,
        "certificate"
      );
      certSubject = info.subject;
      certValidTo = info.validTo;
      certFingerprint = info.fingerprint;
    }

    let atvVaultJson = existing?.atvVaultJson || "";
    let atvUsernameHint = existing?.atvUsernameHint || "";
    if (typeof body.atvUsername === "string" && body.atvUsername.trim() && typeof body.atvPassword === "string" && body.atvPassword) {
      const userTrim = body.atvUsername.trim();
      atvVaultJson = await sealFiscalSecret(
        { username: userTrim, password: body.atvPassword },
        workspaceId,
        env,
        "api-credentials"
      );
      atvUsernameHint = userTrim;
    }

    const data = {
      environment: env,
      issuerIdType: String(body.issuerIdType || "02"),
      issuerLegalId: String(body.issuerLegalId || "").replace(/\D/g, ""),
      issuerLegalName: String(body.issuerLegalName || "").trim(),
      issuerCommercial: String(body.issuerCommercial || "").trim(),
      issuerActivity: String(body.issuerActivity || "").trim(),
      issuerEmail: String(body.issuerEmail || "").trim(),
      issuerPhone: String(body.issuerPhone || "").trim(),
      province: String(body.province || "1").trim(),
      canton: String(body.canton || "01").trim().padStart(2, "0"),
      district: String(body.district || "01").trim().padStart(2, "0"),
      directions: String(body.directions || "").trim(),
      branch: String(body.branch || "001").replace(/\D/g, "").padStart(3, "0").slice(-3),
      terminal: String(body.terminal || "00001").replace(/\D/g, "").padStart(5, "0").slice(-5),
      nextFeNumber: Math.max(1, Number(body.nextFeNumber) || 1),
      nextTeNumber: Math.max(1, Number(body.nextTeNumber) || 1),
      nextNcNumber: Math.max(1, Number(body.nextNcNumber) || 1),
      defaultCabys: String(body.defaultCabys || "").replace(/\D/g, "").slice(0, 13),
      certVaultJson,
      certSubject,
      certValidTo,
      certFingerprint,
      atvVaultJson,
      atvUsernameHint,
    };

    const saved = await prisma.fiscalConfig.upsert({
      where: { id: workspaceId },
      update: data,
      create: { id: workspaceId, ...data },
    });

    return NextResponse.json({
      ok: true,
      message: "✅ Configuración fiscal, llave .p12 y credenciales ATV guardadas de forma cifrada.",
      certSubject: saved.certSubject,
      certValidTo: saved.certValidTo,
    });
  } catch (err) {
    console.error("FE config POST error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error guardando configuración fiscal." },
      { status: 400 }
    );
  }
}
