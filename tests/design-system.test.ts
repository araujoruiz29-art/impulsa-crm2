import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();

test("DESIGN.md exists with Stitch-compatible YAML frontmatter and all 6 sections", () => {
  const designMdPath = path.join(repoRoot, ".stitch/DESIGN.md");
  assert.ok(fs.existsSync(designMdPath), "Expected .stitch/DESIGN.md to exist");

  const content = fs.readFileSync(designMdPath, "utf8");
  assert.ok(content.startsWith("---\n"), "Expected YAML frontmatter at top of DESIGN.md");
  assert.ok(content.includes("name: Impulsa CRM"));
  assert.ok(content.includes("primary: '#22115d'"));
  assert.ok(content.includes("Plus Jakarta Sans"));
  assert.ok(content.includes("## 1. Visual Theme & Atmosphere"));
  assert.ok(content.includes("## 2. Color Palette & Roles"));
  assert.ok(content.includes("## 3. Typography Rules"));
  assert.ok(content.includes("## 4. Component Stylings"));
  assert.ok(content.includes("## 5. Layout Principles"));
  assert.ok(content.includes("## 6. Design System Notes for Stitch Generation"));
});

test("layout.tsx loads next/font/google typography and binds CSS variables", () => {
  const layout = fs.readFileSync(path.join(repoRoot, "src/app/layout.tsx"), "utf8");
  assert.ok(layout.includes('from "next/font/google"'));
  assert.ok(layout.includes("Inter"));
  assert.ok(layout.includes("Plus_Jakarta_Sans"));
  assert.ok(layout.includes("JetBrains_Mono"));
  assert.ok(layout.includes("--font-inter"));
  assert.ok(layout.includes("--font-jakarta"));
  assert.ok(layout.includes("--font-jetbrains-mono"));
});

test("globals.css defines semantic tokens, @theme font bindings, and accessible prefers-reduced-motion", () => {
  const css = fs.readFileSync(path.join(repoRoot, "src/app/globals.css"), "utf8");
  assert.ok(css.includes("@theme inline"));
  assert.ok(css.includes("--font-display"));
  assert.ok(css.includes("--surface-canvas"));
  assert.ok(css.includes("--ink-primary"));
  assert.ok(css.includes("@media (prefers-reduced-motion: reduce)"));
  assert.ok(
    !css.includes("0.01ms"),
    "Must not use jarring animation-duration: 0.01ms anti-pattern"
  );
});

test("Static brand logos use next/image with priority", () => {
  for (const relPath of [
    "src/app/login/page.tsx",
    "src/components/AppShell.tsx",
    "src/app/admin/page.tsx",
  ]) {
    const src = fs.readFileSync(path.join(repoRoot, relPath), "utf8");
    assert.ok(src.includes('import Image from "next/image"'), `${relPath} should import next/image`);
    assert.ok(
      src.includes("<Image") && src.includes("/brand/impulsa-symbol.svg"),
      `${relPath} should render /brand/impulsa-symbol.svg via next/image`
    );
  }
});
