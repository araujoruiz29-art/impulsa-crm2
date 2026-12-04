import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

import { resolveRuntimeDbUrl, prisma } from "../src/lib/prisma";
import { createSessionToken, getAuthConfig, verifySessionToken } from "../src/lib/auth";
import nextConfig from "../next.config";

const repoRoot = process.cwd();

function withEnv<T>(overrides: Record<string, string | undefined>, fn: () => T): T {
  const previous = new Map<string, string | undefined>();
  for (const [key, value] of Object.entries(overrides)) {
    previous.set(key, process.env[key]);
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
  try {
    return fn();
  } finally {
    for (const [key, value] of previous.entries()) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  }
}

async function withEnvAsync<T>(
  overrides: Record<string, string | undefined>,
  fn: () => Promise<T>
): Promise<T> {
  const previous = new Map<string, string | undefined>();
  for (const [key, value] of Object.entries(overrides)) {
    previous.set(key, process.env[key]);
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
  try {
    return await fn();
  } finally {
    for (const [key, value] of previous.entries()) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  }
}

test("1. Prisma DB pooling: prioritizes DATABASE_URL_POOLED and POSTGRES_PRISMA_URL before direct URLs", () => {
  const pooledFirst = resolveRuntimeDbUrl({
    NODE_ENV: "production",
    DATABASE_URL_POOLED: "postgresql://user:pass@ep-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require",
    POSTGRES_PRISMA_URL: "postgresql://user:pass@prisma-pool.example.com/db",
    POSTGRES_URL: "postgresql://user:pass@direct.example.com/db",
    POSTGRES_URL_NON_POOLING: "postgresql://user:pass@non-pooling.example.com/db",
  });
  assert.ok(pooledFirst?.includes("ep-pooler.us-east-1.aws.neon.tech"));
  assert.ok(pooledFirst?.includes("connection_limit=3"));
  assert.ok(pooledFirst?.includes("pool_timeout=20"));

  const prismaUrlSecond = resolveRuntimeDbUrl({
    NODE_ENV: "production",
    POSTGRES_PRISMA_URL: "postgres://user:pass@prisma-pool.example.com/db?sslmode=require",
    POSTGRES_URL: "postgres://user:pass@direct.example.com/db",
    POSTGRES_URL_NON_POOLING: "postgres://user:pass@non-pooling.example.com/db",
  });
  assert.ok(prismaUrlSecond?.includes("prisma-pool.example.com"));
  assert.ok(prismaUrlSecond?.includes("connection_limit=3"));
  assert.ok(prismaUrlSecond?.includes("pool_timeout=20"));
});

test("1. Prisma DB pooling: appends connection_limit=3&pool_timeout=20 only in serverless/production when missing", () => {
  const onVercel = resolveRuntimeDbUrl({
    NODE_ENV: "development",
    VERCEL: "1",
    DATABASE_URL_POOLED: "postgresql://user:pass@db.example.com/app",
  });
  assert.equal(
    onVercel,
    "postgresql://user:pass@db.example.com/app?connection_limit=3&pool_timeout=20"
  );

  const preservesExplicitLimit = resolveRuntimeDbUrl({
    NODE_ENV: "production",
    VERCEL: "1",
    DATABASE_URL_POOLED: "postgresql://user:pass@db.example.com/app?connection_limit=5",
  });
  assert.equal(
    preservesExplicitLimit,
    "postgresql://user:pass@db.example.com/app?connection_limit=5"
  );

  const localDevUnchanged = resolveRuntimeDbUrl({
    NODE_ENV: "development",
    DATABASE_URL: "postgresql://user:pass@localhost:5432/app",
  });
  assert.equal(localDevUnchanged, "postgresql://user:pass@localhost:5432/app");
});

test("1. Prisma DB pooling: retains global singleton in production", () => {
  const globalForPrisma = globalThis as unknown as { prisma?: unknown };
  assert.equal(globalForPrisma.prisma, prisma);

  const prismaSource = fs.readFileSync(path.join(repoRoot, "src/lib/prisma.ts"), "utf8");
  assert.doesNotMatch(
    prismaSource,
    /if\s*\(\s*process\.env\.NODE_ENV\s*!==\s*["']production["']\s*\)\s*globalForPrisma\.prisma/,
    "Prisma singleton must also be retained in production"
  );
});

test("2. Auth hardening: getAuthConfig fails closed in production if secret is missing or placeholder", () => {
  withEnv(
    {
      VERCEL_ENV: "production",
      CRM_AUTH_SECRET: undefined,
      CRM_ADMIN_PASSWORD: undefined,
    },
    () => {
      assert.throws(() => getAuthConfig(), /CRM_AUTH_SECRET/);
    }
  );

  withEnv(
    {
      VERCEL_ENV: "production",
      CRM_AUTH_SECRET: "impulsa-crm-local-secret-change-in-prod-2026",
      CRM_ADMIN_PASSWORD: undefined,
    },
    () => {
      assert.throws(() => getAuthConfig(), /CRM_AUTH_SECRET/);
    }
  );

  withEnv(
    {
      VERCEL_ENV: "production",
      CRM_AUTH_SECRET: "prod-strong-secret-value-9f8e7d6c5b4a",
      CRM_ADMIN_PASSWORD: undefined,
    },
    () => {
      const cfg = getAuthConfig();
      assert.equal(cfg.secret, "prod-strong-secret-value-9f8e7d6c5b4a");
      assert.equal(cfg.adminPassword, "");
    }
  );
});

test("2. Auth hardening: verifySessionToken accepts 5-part tokens and rejects legacy 3-part SUPERADMIN tokens", async () => {
  const secret = "test-strong-secret-for-unit-tests-2026";
  await withEnvAsync(
    {
      VERCEL_ENV: "production",
      CRM_AUTH_SECRET: secret,
    },
    async () => {
      const validToken = await createSessionToken("owner@empresa.com", "usr_123", "OWNER");
      const session = await verifySessionToken(validToken);
      assert.deepEqual(session, {
        userId: "usr_123",
        email: "owner@empresa.com",
        role: "OWNER",
      });

      // Forge a properly signed legacy 3-part token: email|exp|sig
      const exp = String(Date.now() + 60_000);
      const legacyPayload = `admin@impulsacrm.com|${exp}`;
      const legacySig = crypto
        .createHmac("sha256", secret)
        .update(legacyPayload)
        .digest("hex");
      const legacyToken = `${legacyPayload}|${legacySig}`;

      const legacySession = await verifySessionToken(legacyToken);
      assert.equal(legacySession, null);
    }
  );
});

test("3. Deploy safety and reproducible lockfile: package.json and vercel.json", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));
  assert.ok(typeof pkg.scripts?.["vercel-build"] === "string");
  assert.ok(
    !pkg.scripts["vercel-build"].includes("--accept-data-loss"),
    "vercel-build must not use --accept-data-loss"
  );
  assert.equal(pkg.scripts?.test, "tsx --test tests/*.test.ts");

  const vercelJson = JSON.parse(fs.readFileSync(path.join(repoRoot, "vercel.json"), "utf8"));
  assert.equal(vercelJson.installCommand, "pnpm install --frozen-lockfile");
});

test("4. Security headers: next.config.ts includes Content-Security-Policy compatible with Next.js, media/blob, and Meta SDK", async () => {
  assert.equal(typeof nextConfig.headers, "function");
  const headerRules = await nextConfig.headers!();
  const rootRule = headerRules.find((r) => r.source === "/(.*)");
  assert.ok(rootRule, "Expected security headers rule for /(.*)");

  const cspHeader = rootRule.headers.find((h) => h.key === "Content-Security-Policy");
  assert.ok(cspHeader, "Expected Content-Security-Policy header");
  assert.ok(cspHeader.value.includes("default-src 'self'"));
  assert.ok(cspHeader.value.includes("https://connect.facebook.net"));
  assert.ok(cspHeader.value.includes("media-src") && cspHeader.value.includes("blob:"));
  assert.ok(cspHeader.value.includes("img-src") && cspHeader.value.includes("blob:"));
  assert.ok(cspHeader.value.includes("object-src 'none'"));
  assert.ok(cspHeader.value.includes("frame-ancestors 'none'"));
});

test("5. PWA Service Worker safety: sw.js never intercepts navigation redirects with undefined cache fallback and disables HTTP caching", async () => {
  const swSrc = fs.readFileSync(path.join(repoRoot, "public/sw.js"), "utf8");
  assert.ok(!swSrc.includes("caches.match(event.request)"), "sw.js must not resolve uncached requests to undefined");
  assert.ok(
    !swSrc.includes("event.respondWith(fetch(event.request)"),
    "sw.js must not intercept navigation/redirect requests via event.respondWith(fetch(...))"
  );

  const headerRules = await nextConfig.headers!();
  const swRule = headerRules.find((r) => r.source === "/sw.js");
  assert.ok(swRule, "Expected header rule for /sw.js");
  const cacheHeader = swRule.headers.find((h) => h.key === "Cache-Control");
  assert.ok(cacheHeader?.value.includes("no-cache"), "Expected /sw.js Cache-Control to include no-cache");
});
