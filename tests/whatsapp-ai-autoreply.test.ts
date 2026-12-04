import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  buildRecentConversationHistory,
  needsDefaultWhatsAppAiRule,
} from "../src/lib/automations";
import { deterministicFallbackAnalysis } from "../src/lib/crm-autopilot";

const repoRoot = process.cwd();

test("1. Self-healing WhatsApp AI rule detection respects explicit pause", () => {
  assert.equal(needsDefaultWhatsAppAiRule("NEW_WHATSAPP_MESSAGE", []), true);
  assert.equal(
    needsDefaultWhatsAppAiRule("NEW_WHATSAPP_MESSAGE", [{ actionType: "CREATE_TASK", active: true }]),
    true
  );
  assert.equal(
    needsDefaultWhatsAppAiRule("NEW_WHATSAPP_MESSAGE", [{ actionType: "AI_REPLY", active: false }]),
    false
  );
  assert.equal(
    needsDefaultWhatsAppAiRule("NEW_WHATSAPP_MESSAGE", [{ actionType: "AI_REPLY", active: true }]),
    false
  );
  assert.equal(needsDefaultWhatsAppAiRule("QUOTE_SENT", []), false);
});

test("2. buildRecentConversationHistory reverses descending messages and strips trailing duplicate inbound prompt", () => {
  const descMessages = [
    { direction: "INBOUND", body: "Que horario tienen?" },
    { direction: "OUTBOUND", body: "¡Hola! ¿En qué te podemos ayudar?" },
    { direction: "INBOUND", body: "hola" },
  ];

  const history = buildRecentConversationHistory(descMessages, "Que horario tienen?");
  assert.deepEqual(history, [
    { role: "Cliente", body: "hola" },
    { role: "Asistente", body: "¡Hola! ¿En qué te podemos ayudar?" },
  ]);

  const historyWithEarlierDuplicate = buildRecentConversationHistory(
    [
      { direction: "OUTBOUND", body: "Con gusto, atendemos de L-V 8am a 5pm." },
      { direction: "INBOUND", body: "Que horario tienen?" },
      { direction: "INBOUND", body: "hola" },
    ],
    "Que horario tienen?"
  );
  assert.deepEqual(historyWithEarlierDuplicate, [
    { role: "Cliente", body: "hola" },
    { role: "Cliente", body: "Que horario tienen?" },
    { role: "Asistente", body: "Con gusto, atendemos de L-V 8am a 5pm." },
  ]);
});

test("3. deterministicFallbackAnalysis avoids false COMPRA_REAL / COTIZADO on generic bot menu greetings", () => {
  const genericGreetingRes = deterministicFallbackAnalysis(
    [
      { direction: "INBOUND", body: "hola" },
      {
        direction: "OUTBOUND",
        body: "¡Hola araujoruiz29! ¿En qué te podemos ayudar hoy en *Mi Empresa*? Puedo consultarte precios y catálogo, revisar disponibilidad de citas, ver el estado de tus proformas o conectarte con un asesor.",
      },
      { direction: "INBOUND", body: "Que horario tienen?" },
    ],
    "NUEVO"
  );
  assert.equal(genericGreetingRes.stage, "CONTACTADO");
  assert.equal(genericGreetingRes.buyingIntent, "CONSULTA");
  assert.equal(genericGreetingRes.buyingScore, 20);

  const realQuoteRes = deterministicFallbackAnalysis(
    [
      { direction: "INBOUND", body: "Hola, ocupo cotizar 20 camisas polo bordadas" },
      { direction: "OUTBOUND", body: "Claro, cada camisa sale en ₡8.500 IVA incluido." },
    ],
    "NUEVO"
  );
  assert.equal(realQuoteRes.stage, "COTIZADO");
  assert.equal(realQuoteRes.buyingIntent, "COMPRA_REAL");
  assert.equal(realQuoteRes.buyingScore, 65);

  const wonRes = deterministicFallbackAnalysis(
    [
      { direction: "INBOUND", body: "Hola, ocupo cotizar 20 camisas polo bordadas" },
      { direction: "OUTBOUND", body: "Claro, te paso la proforma #1024 por ₡170.000." },
      { direction: "INBOUND", body: "Listo, aquí tienes el comprobante del SINPE hecho" },
    ],
    "COTIZADO"
  );
  assert.equal(wonRes.stage, "GANADO");
  assert.equal(wonRes.buyingIntent, "COMPRA_REAL");
  assert.equal(wonRes.buyingScore, 95);
});

test("4. Multi-tenant rule provisioning and logging hardening checks", () => {
  const adminCompaniesSrc = fs.readFileSync(
    path.join(repoRoot, "src/app/api/admin/companies/route.ts"),
    "utf8"
  );
  assert.match(adminCompaniesSrc, /ensureDefaultWhatsAppAiRule\s*\(/);

  const prismaSrc = fs.readFileSync(path.join(repoRoot, "src/lib/prisma.ts"), "utf8");
  assert.doesNotMatch(prismaSrc, /from\s+["']\.\/automations["']/);
  assert.match(prismaSrc, /automationRule[\s\S]*NEW_WHATSAPP_MESSAGE[\s\S]*AI_REPLY/);

  const automationsSrc = fs.readFileSync(path.join(repoRoot, "src/lib/automations.ts"), "utf8");
  assert.match(automationsSrc, /automationLog\.create\(\{\s*data:\s*\{\s*workspaceId/);
  assert.match(automationsSrc, /externalMessageId/);

  const conversationsRouteSrc = fs.readFileSync(
    path.join(repoRoot, "src/app/api/conversations/route.ts"),
    "utf8"
  );
  assert.match(conversationsRouteSrc, /runTriggerAutomations\([^)]*\{\s*workspaceId,/);
});
