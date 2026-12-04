import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { extractLocalPersona } from "../src/lib/ai-agent";

const repoRoot = process.cwd();

test("1. extractLocalPersona parses explicit Nombre and Saludo inicial lines", () => {
  const prompt = [
    "Nombre: Sofía",
    'Saludo inicial: "¡Hola! 👋 Bienvenido a {{empresa}}. Soy Sofía, tu asistente virtual. ¿En qué te ayudo?"',
    "",
    "Responde en mensajes breves.",
  ].join("\n");

  const parsed = extractLocalPersona(prompt);
  assert.equal(parsed.assistantName, "Sofía");
  assert.equal(
    parsed.customGreeting,
    "¡Hola! 👋 Bienvenido a {{empresa}}. Soy Sofía, tu asistente virtual. ¿En qué te ayudo?"
  );
});

test("2. extractLocalPersona parses natural phrasing without mistaking generic adjectives/nouns", () => {
  assert.deepEqual(
    extractLocalPersona("Eres Camila, asesora virtual amable de El Caminante."),
    { assistantName: "Camila", customGreeting: "" }
  );
  assert.deepEqual(
    extractLocalPersona("Te llamas valeria y atiendes dudas de clientes."),
    { assistantName: "Valeria", customGreeting: "" }
  );
  assert.deepEqual(
    extractLocalPersona("Eres muy amable y eres el asistente virtual oficial de Mi Empresa."),
    { assistantName: "", customGreeting: "" }
  );
  assert.deepEqual(extractLocalPersona(""), { assistantName: "", customGreeting: "" });
});

test("3. Multi-tenant UI hardening: AppShell hides inline creation, blocks SuperAdmin -> defaultSeller impersonation, and clears brand cache on logout", () => {
  const appShellSrc = fs.readFileSync(path.join(repoRoot, "src/components/AppShell.tsx"), "utf8");
  assert.ok(
    !appShellSrc.includes("Crear nueva empresa"),
    "AppShell must not render + Crear nueva empresa"
  );
  assert.ok(
    !appShellSrc.includes("newWsOpen"),
    "AppShell must not keep legacy inline company modal state"
  );
  assert.match(
    appShellSrc,
    /fetch\(["']\/api\/workspaces["'],\s*\{\s*cache:\s*["']no-store["']\s*\}\)/
  );
  assert.match(
    appShellSrc,
    /userRole\s*===\s*["']SUPERADMIN["']\s*\?\s*currentUserName\s*\|\|\s*["']SuperAdmin["']/
  );
  assert.match(appShellSrc, /localStorage\.removeItem\(["']impulsa_login_brand["']\)/);

  const adminPageSrc = fs.readFileSync(path.join(repoRoot, "src/app/admin/page.tsx"), "utf8");
  assert.match(adminPageSrc, /localStorage\.removeItem\(["']impulsa_login_brand["']\)/);
});

test("4. Multi-tenant API & cookie hardening: workspaces, logout, login, and dashboard enforce strict isolation and no-store cache", () => {
  const workspacesSrc = fs.readFileSync(
    path.join(repoRoot, "src/app/api/workspaces/route.ts"),
    "utf8"
  );
  assert.match(workspacesSrc, /export\s+const\s+dynamic\s*=\s*["']force-dynamic["']/);
  assert.match(workspacesSrc, /["']Cache-Control["']:\s*["']no-store, private["']/);
  assert.match(workspacesSrc, /userName\s*=\s*["']SuperAdmin["']/);
  assert.match(
    workspacesSrc,
    /session\?\.role\s*===\s*["']SUPERADMIN["']\s*\?\s*["']default["']\s*:\s*["']["']/
  );
  assert.match(workspacesSrc, /status:\s*403/);

  const logoutSrc = fs.readFileSync(
    path.join(repoRoot, "src/app/api/auth/logout/route.ts"),
    "utf8"
  );
  assert.match(logoutSrc, /sameSite:\s*["']lax["']/);
  assert.match(logoutSrc, /secure:\s*isProd/);
  assert.match(logoutSrc, /["']Cache-Control["']:\s*["']no-store["']/);

  const dashboardSrc = fs.readFileSync(
    path.join(repoRoot, "src/app/api/dashboard/route.ts"),
    "utf8"
  );
  assert.match(dashboardSrc, /workspaceId\.startsWith\(["']__["']\)[\s\S]*status:\s*403/);
});
