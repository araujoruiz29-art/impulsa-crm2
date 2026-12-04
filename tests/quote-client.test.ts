import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { resolveOrCreateClientForQuote } from "../src/lib/quote-client";

interface FakeClient {
  id: string;
  workspaceId: string;
  code: string;
  company: string;
  contactName: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  stage: string;
  contactType: string;
  source: string;
  estimatedValue: number;
  assignedTo: string;
  notes: string;
}

function createFakeDb(initial: FakeClient[] = []) {
  const rows: FakeClient[] = [...initial];
  let seq = 1;

  const matches = (row: FakeClient, where: Record<string, unknown>): boolean => {
    for (const [k, v] of Object.entries(where)) {
      if (k === "OR" && Array.isArray(v)) {
        if (!v.some((sub) => matches(row, sub as Record<string, unknown>))) return false;
      } else if ((row as unknown as Record<string, unknown>)[k] !== v) {
        return false;
      }
    }
    return true;
  };

  return {
    rows,
    client: {
      findFirst: async ({ where }: { where: Record<string, unknown> }) =>
        rows.find((r) => matches(r, where)) ?? null,
      create: async ({ data }: { data: Omit<FakeClient, "id"> }) => {
        const created: FakeClient = { id: `cli_${seq++}`, ...data };
        rows.push(created);
        return created;
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<FakeClient> }) => {
        const idx = rows.findIndex((r) => r.id === where.id);
        if (idx === -1) throw new Error("Not found");
        rows[idx] = { ...rows[idx], ...data };
        return rows[idx];
      },
    },
  };
}

test("creates a new CRM contact when a proforma is saved/sent with manual client details", async () => {
  const db = createFakeDb();

  const res = await resolveOrCreateClientForQuote(
    {
      workspaceId: "ws_1",
      clientId: null,
      clientCompany: "belleza y estilo",
      clientContact: "magaly",
      clientPhone: "8888-1234",
      clientEmail: "",
      seller: "Carlos",
      estimatedValue: 225000,
      promoteToCotizado: true,
      source: "WHATSAPP",
      quoteNumber: 1001,
    },
    db as never
  );

  assert.equal(res.created, true);
  assert.ok(res.clientId);
  assert.equal(db.rows.length, 1);
  assert.equal(db.rows[0].company, "belleza y estilo");
  assert.equal(db.rows[0].contactName, "magaly");
  assert.equal(db.rows[0].whatsapp, "50688881234");
  assert.equal(db.rows[0].stage, "COTIZADO");
  assert.equal(db.rows[0].estimatedValue, 225000);
});

test("reuses existing contact by phone/email without creating duplicates and promotes stage on send", async () => {
  const db = createFakeDb([
    {
      id: "cli_existing",
      workspaceId: "ws_1",
      code: "",
      company: "belleza y estilo",
      contactName: "",
      phone: "8888-1234",
      whatsapp: "50688881234",
      email: "",
      address: "",
      stage: "NUEVO",
      contactType: "CLIENTE",
      source: "WHATSAPP",
      estimatedValue: 0,
      assignedTo: "Asesor",
      notes: "",
    },
  ]);

  const res = await resolveOrCreateClientForQuote(
    {
      workspaceId: "ws_1",
      clientId: null,
      clientCompany: "belleza y estilo",
      clientContact: "magaly",
      clientPhone: "8888-1234",
      clientEmail: "magaly@belleza.cr",
      estimatedValue: 225000,
      promoteToCotizado: true,
      quoteNumber: 1001,
    },
    db as never
  );

  assert.equal(res.created, false);
  assert.equal(res.clientId, "cli_existing");
  assert.equal(db.rows.length, 1);
  assert.equal(db.rows[0].contactName, "magaly");
  assert.equal(db.rows[0].email, "magaly@belleza.cr");
  assert.equal(db.rows[0].stage, "COTIZADO");
  assert.equal(db.rows[0].estimatedValue, 225000);
});

test("does not create a placeholder contact for generic Cliente General with no contact details", async () => {
  const db = createFakeDb();

  const res = await resolveOrCreateClientForQuote(
    {
      workspaceId: "ws_1",
      clientCompany: "Cliente General",
    },
    db as never
  );

  assert.equal(res.created, false);
  assert.equal(res.clientId, null);
  assert.equal(db.rows.length, 0);
});

test("all quote mutation routes invoke resolveOrCreateClientForQuote", () => {
  const repoRoot = process.cwd();
  const routes = [
    "src/app/api/quotes/route.ts",
    "src/app/api/quotes/[id]/route.ts",
    "src/app/api/quotes/[id]/send/route.ts",
  ];
  for (const rel of routes) {
    const src = fs.readFileSync(path.join(repoRoot, rel), "utf8");
    assert.ok(
      src.includes("resolveOrCreateClientForQuote"),
      `${rel} must call resolveOrCreateClientForQuote`
    );
  }
});
