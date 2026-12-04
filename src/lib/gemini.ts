// Resilient Google Gemini caller with automatic fallback across available Flash models
// Handles 404 (deprecated model), 429 (rate limit) and 503 (temporary high demand spike) automatically.

export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
export const DEFAULT_GEMINI_OPENROUTER_MODEL = "google/gemini-2.5-flash";

export const GEMINI_FALLBACK_MODELS = [
  DEFAULT_GEMINI_MODEL,
  "gemini-flash-lite-latest",
  "gemini-2.5-flash-lite",
  "gemini-flash-latest",
  "gemini-2.0-flash",
] as const;

export function resolveGeminiModel(
  preferredModel?: string,
  provider: "gemini" | "openrouter" = "gemini"
): string {
  const cleaned = (preferredModel || "").trim();
  if (provider === "openrouter") {
    if (!cleaned) return DEFAULT_GEMINI_OPENROUTER_MODEL;
    return cleaned.includes("/") ? cleaned : `google/${cleaned}`;
  }
  if (!cleaned) return DEFAULT_GEMINI_MODEL;
  return cleaned.replace(/^google\//i, "");
}

export interface GeminiCallInput {
  apiKey: string;
  preferredModel?: string;
  systemInstruction?: string;
  parts: Array<Record<string, unknown>>;
  temperature?: number;
  maxOutputTokens?: number;
  enableGoogleSearch?: boolean;
}

export interface GeminiFunctionDeclaration {
  name: string;
  description: string;
  parameters: {
    type: "OBJECT";
    properties: Record<string, { type: string; description: string; enum?: string[] }>;
    required?: string[];
  };
}

export interface GeminiToolExecutionResult {
  ok: boolean;
  summary: string;
  data: unknown;
  durationMs: number;
  dryRun?: boolean;
}

export interface GeminiToolTrace {
  tool: string;
  args: Record<string, unknown>;
  ok: boolean;
  summary: string;
  durationMs: number;
  dryRun?: boolean;
}

export interface GeminiToolCallInput {
  apiKey: string;
  preferredModel?: string;
  systemInstruction?: string;
  contents: Array<{ role: "user" | "model" | "function"; parts: Array<Record<string, unknown>> }>;
  functionDeclarations: GeminiFunctionDeclaration[];
  executeTool: (name: string, args: Record<string, unknown>) => Promise<GeminiToolExecutionResult>;
  temperature?: number;
  maxOutputTokens?: number;
  maxRounds?: number;
}

function buildCandidateModels(preferredModel?: string): string[] {
  const candidates: string[] = [];
  const pref = resolveGeminiModel(preferredModel, "gemini");
  if (pref) {
    candidates.push(pref);
  }
  for (const m of GEMINI_FALLBACK_MODELS) {
    if (!candidates.includes(m)) candidates.push(m);
  }
  return candidates;
}

export async function callGeminiResilient(input: GeminiCallInput): Promise<{
  text: string;
  modelUsed: string;
}> {
  const candidates = buildCandidateModels(input.preferredModel);
  let lastError = "No se pudo conectar con Gemini API.";

  for (const model of candidates) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(input.apiKey)}`;

      const payload: Record<string, unknown> = {
        contents: [{ role: "user", parts: input.parts }],
        generationConfig: {
          temperature: input.temperature ?? 0.35,
          maxOutputTokens: input.maxOutputTokens ?? 900,
        },
      };
      if (input.systemInstruction) {
        payload.systemInstruction = { parts: [{ text: input.systemInstruction }] };
      }
      if (input.enableGoogleSearch) {
        payload.tools = [{ google_search: {} }];
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 18000);

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      }).finally(() => clearTimeout(timeout));

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const msg = data?.error?.message || `HTTP ${res.status}`;
        lastError = `[${model}] ${msg}`;
        if (res.status === 429) {
          await new Promise((r) => setTimeout(r, 1200));
        }
        if ([404, 429, 500, 503].includes(res.status)) {
          continue;
        }
        throw new Error(lastError);
      }

      const parts = Array.isArray(data?.candidates?.[0]?.content?.parts)
        ? data.candidates[0].content.parts
        : [];
      const text = parts
        .map((p: { text?: string }) => (typeof p?.text === "string" ? p.text : ""))
        .join("\n")
        .trim();
      if (text) {
        return { text, modelUsed: model };
      }
      lastError = `[${model}] Respuesta vacía.`;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  throw new Error(lastError);
}

export async function callGeminiWithToolsResilient(input: GeminiToolCallInput): Promise<{
  text: string;
  modelUsed: string;
  toolTraces: GeminiToolTrace[];
}> {
  const candidates = buildCandidateModels(input.preferredModel);
  const maxRounds = Math.min(Math.max(input.maxRounds ?? 4, 1), 6);
  let lastError = "No se pudo conectar con Gemini API.";

  for (const model of candidates) {
    const toolTraces: GeminiToolTrace[] = [];
    const contents: Array<{ role: string; parts: Array<Record<string, unknown>> }> = input.contents.map(
      (c) => ({ role: c.role, parts: [...c.parts] })
    );
    let modelRetryableError = false;

    try {
      for (let round = 0; round < maxRounds; round++) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent?key=${encodeURIComponent(input.apiKey)}`;

        const payload: Record<string, unknown> = {
          contents,
          generationConfig: {
            temperature: input.temperature ?? 0.35,
            maxOutputTokens: input.maxOutputTokens ?? 900,
          },
        };
        if (input.systemInstruction) {
          payload.systemInstruction = { parts: [{ text: input.systemInstruction }] };
        }
        if (input.functionDeclarations.length > 0 && round < maxRounds - 1) {
          payload.tools = [{ functionDeclarations: input.functionDeclarations }];
        }

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 18000);

        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: controller.signal,
        }).finally(() => clearTimeout(timeout));

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          const msg = data?.error?.message || `HTTP ${res.status}`;
          lastError = `[${model}] ${msg}`;
          if (res.status === 429) {
            await new Promise((r) => setTimeout(r, 1200));
          }
          if ([400, 404, 429, 500, 503].includes(res.status)) {
            modelRetryableError = true;
            break;
          }
          throw new Error(lastError);
        }

        const parts: Array<Record<string, unknown>> =
          data?.candidates?.[0]?.content?.parts || [];
        const fnCalls = parts.filter((p) => Boolean(p.functionCall));

        if (fnCalls.length === 0) {
          const text = parts
            .map((p) => (typeof p.text === "string" ? p.text : ""))
            .join("")
            .trim();
          if (text) {
            return { text, modelUsed: model, toolTraces };
          }
          lastError = `[${model}] Respuesta vacía.`;
          modelRetryableError = true;
          break;
        }

        // Append model functionCall turn
        contents.push({ role: "model", parts });

        // Execute every requested DB tool and send functionResponse parts back
        const responseParts: Array<Record<string, unknown>> = [];
        for (const callPart of fnCalls) {
          const fc = callPart.functionCall as { name?: string; args?: Record<string, unknown> };
          const toolName = String(fc?.name || "");
          const toolArgs = fc?.args && typeof fc.args === "object" ? fc.args : {};
          const execRes = await input.executeTool(toolName, toolArgs);
          toolTraces.push({
            tool: toolName,
            args: toolArgs,
            ok: execRes.ok,
            summary: execRes.summary,
            durationMs: execRes.durationMs,
            dryRun: execRes.dryRun,
          });
          responseParts.push({
            functionResponse: {
              name: toolName,
              response: {
                ok: execRes.ok,
                summary: execRes.summary,
                result: execRes.data,
              },
            },
          });
        }
        contents.push({ role: "user", parts: responseParts });
      }

      if (!modelRetryableError) {
        break;
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  throw new Error(lastError);
}
