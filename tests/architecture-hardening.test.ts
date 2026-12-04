import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { checkSharedRateLimit } from "../src/lib/security";
import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GEMINI_OPENROUTER_MODEL,
  GEMINI_FALLBACK_MODELS,
  resolveGeminiModel,
} from "../src/lib/gemini";
import { getWhatsAppWindowInfo, type Conv } from "../src/app/bandeja/types";

const repoRoot = process.cwd();

test("1. Shared rate limiting: RateLimitBucket model exists and API routes use checkSharedRateLimit", async () => {
  const schema = fs.readFileSync(path.join(repoRoot, "prisma/schema.prisma"), "utf8");
  assert.ok(schema.includes("model RateLimitBucket"), "Expected RateLimitBucket model in Prisma schema");

  const rateLimitedRoutes = [
    "src/app/api/auth/login/route.ts",
    "src/app/api/auth/register/route.ts",
    "src/app/api/v1/leads/route.ts",
    "src/app/api/public/booking/[workspace]/route.ts",
    "src/app/api/public/quotes/[id]/route.ts",
    "src/app/api/public/store/[workspace]/route.ts",
  ];

  for (const relPath of rateLimitedRoutes) {
    const src = fs.readFileSync(path.join(repoRoot, relPath), "utf8");
    assert.ok(
      src.includes("checkSharedRateLimit"),
      `${relPath} should use checkSharedRateLimit`
    );
  }

  // Runtime check (gracefully falls back to memory when no live DB/Redis is running in unit test)
  const uniqueKey = `test-rl-${Date.now()}-${Math.random()}`;
  const first = await checkSharedRateLimit(uniqueKey, 2, 60_000);
  const second = await checkSharedRateLimit(uniqueKey, 2, 60_000);
  const third = await checkSharedRateLimit(uniqueKey, 2, 60_000);
  assert.equal(first.allowed, true);
  assert.equal(second.allowed, true);
  assert.equal(third.allowed, false);
  assert.ok(third.retryAfterSec >= 1);
});

test("2. Unified Gemini models: resolveGeminiModel normalizes provider prefixes and fallbacks", () => {
  assert.equal(resolveGeminiModel(undefined, "gemini"), DEFAULT_GEMINI_MODEL);
  assert.equal(resolveGeminiModel("google/gemini-2.5-flash", "gemini"), "gemini-2.5-flash");
  assert.equal(resolveGeminiModel("gemini-2.5-flash-lite", "gemini"), "gemini-2.5-flash-lite");

  assert.equal(resolveGeminiModel(undefined, "openrouter"), DEFAULT_GEMINI_OPENROUTER_MODEL);
  assert.equal(resolveGeminiModel("gemini-2.5-flash", "openrouter"), "google/gemini-2.5-flash");
  assert.equal(resolveGeminiModel("anthropic/claude-3.5-sonnet", "openrouter"), "anthropic/claude-3.5-sonnet");
  assert.ok(GEMINI_FALLBACK_MODELS.includes(DEFAULT_GEMINI_MODEL));

  for (const relPath of [
    "src/lib/hotel-engine.ts",
    "src/lib/innovation-radar.ts",
    "src/lib/ai-agent.ts",
  ]) {
    const src = fs.readFileSync(path.join(repoRoot, relPath), "utf8");
    assert.ok(
      src.includes("resolveGeminiModel"),
      `${relPath} should use resolveGeminiModel`
    );
    assert.ok(
      !src.includes("generativelanguage.googleapis.com"),
      `${relPath} should delegate Gemini HTTP calls to src/lib/gemini.ts`
    );
  }
});

test("3. Page decomposition: configuracion, bandeja, and campanas extract types and subcomponents", () => {
  const expectedModules = [
    "src/app/configuracion/types.ts",
    "src/app/configuracion/components/TeamTab.tsx",
    "src/app/configuracion/components/AdminCompaniesTab.tsx",
    "src/app/bandeja/types.ts",
    "src/app/bandeja/components/BandejaModals.tsx",
    "src/app/campanas/types.ts",
    "src/app/campanas/components/BroadcastTab.tsx",
  ];

  for (const relPath of expectedModules) {
    assert.ok(
      fs.existsSync(path.join(repoRoot, relPath)),
      `Expected extracted module ${relPath} to exist`
    );
  }

  // Verify extracted pure helper in bandeja/types.ts works accurately
  const recentConv: Conv = {
    id: "c1",
    channel: "WHATSAPP",
    externalId: "50688887777",
    subject: "Consulta",
    status: "OPEN",
    aiEnabled: true,
    unreadCount: 1,
    lastMessageAt: new Date().toISOString(),
    lastMessagePreview: "Hola",
    messages: [
      {
        id: "m1",
        direction: "INBOUND",
        senderName: "Cliente",
        senderRole: "CLIENT",
        subject: "",
        body: "Hola",
        attachmentName: "",
        attachmentUrl: "",
        status: "RECEIVED",
        createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      },
    ],
  };
  const win = getWhatsAppWindowInfo(recentConv);
  assert.equal(win.status, "open");
});
