import { getCompanySettings, getIntegrationSettings, prisma } from "./prisma";
import { callGeminiResilient } from "./gemini";

export const LEARNED_WHATSAPP_DOC_TITLE = "Estilo y Respuestas Aprendidas de WhatsApp";
export const LEARNED_WHATSAPP_CATEGORY = "Aprendizaje WhatsApp";

interface ParsedExchange {
  speaker: "CLIENTE" | "EMPRESA";
  text: string;
}

function anonymizeText(raw: string): string {
  return raw
    .replace(/\b(?:\+?506[\s-]?)?\d{4}[\s-]?\d{4}\b/g, "[TEL]")
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[EMAIL]")
    .replace(/\b\d{1,2}-\d{3,4}-\d{3,6}\b/g, "[CEDULA]")
    .replace(/\bCR\d{20}\b/gi, "[IBAN]")
    .trim();
}

function isNoiseMessage(body: string): boolean {
  const lower = body.trim().toLowerCase();
  if (!lower || lower.length < 2) return true;
  if (
    /<multimedia omitido>|<media omitted>|imagen omitida|audio omitido|video omitido|sticker omitido|documento omitido|se eliminó este mensaje|this message was deleted|los mensajes y las llamadas están cifrados|messages and calls are end-to-end encrypted|reaccionó\s/i.test(
      lower
    )
  ) {
    return true;
  }
  return false;
}

/**
 * Parses standard WhatsApp exported .txt files (Android & iOS, es/en, 12h/24h).
 * Examples:
 * - "12/05/2026, 10:15 a. m. - Mi Empresa: ¡Hola! Con gusto te ayudo"
 * - "[12/05/26, 10:15:02] Juan Perez: Cuánto cuesta?"
 */
export function parseWhatsAppExportTxt(
  rawText: string,
  businessNameHint?: string
): {
  exchanges: ParsedExchange[];
  totalLinesParsed: number;
  detectedSenders: string[];
} {
  const lines = rawText.replace(/\r\n/g, "\n").split("\n");
  const msgRegex =
    /^\[?(\d{1,2}\/\d{1,2}\/\d{2,4})[,\s]+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?\s*m\.?)?)\]?\s*(?:-|\u2013)?\s*([^:]{1,60}):\s*(.*)$/i;

  const rawMessages: Array<{ sender: string; body: string }> = [];

  for (const line of lines) {
    const cleanLine = line.replace(/^\u200e|\ufeff/g, "");
    const m = cleanLine.match(msgRegex);
    if (m) {
      const sender = m[3].trim();
      const body = m[4].trim();
      if (!isNoiseMessage(body)) {
        rawMessages.push({ sender, body });
      }
    } else if (rawMessages.length > 0 && cleanLine.trim().length > 0) {
      const extra = cleanLine.trim();
      if (!isNoiseMessage(extra)) {
        rawMessages[rawMessages.length - 1].body += " " + extra;
      }
    }
  }

  const senderCounts = new Map<string, number>();
  for (const m of rawMessages) {
    senderCounts.set(m.sender, (senderCounts.get(m.sender) || 0) + 1);
  }
  const detectedSenders = Array.from(senderCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name);

  const hintLower = (businessNameHint || "").trim().toLowerCase();
  const isBusinessSender = (sender: string): boolean => {
    const s = sender.toLowerCase();
    if (hintLower && s.includes(hintLower)) return true;
    if (/^(tú|tu|you|ventas|soporte|admin|asesor|tienda|empresa|recepci[oó]n)/i.test(s)) return true;
    return false;
  };

  // If no sender matched hint/keywords, treat the most frequent speaker as EMPRESA when there are 2+ speakers
  const anyExplicitBiz = rawMessages.some((m) => isBusinessSender(m.sender));
  const fallbackBizSender = !anyExplicitBiz && detectedSenders.length >= 2 ? detectedSenders[0] : "";

  const exchanges: ParsedExchange[] = rawMessages.map((m) => ({
    speaker:
      isBusinessSender(m.sender) || (fallbackBizSender && m.sender === fallbackBizSender)
        ? "EMPRESA"
        : "CLIENTE",
    text: anonymizeText(m.body).slice(0, 420),
  }));

  return {
    exchanges,
    totalLinesParsed: rawMessages.length,
    detectedSenders: detectedSenders.slice(0, 10),
  };
}

function sampleTranscriptForPrompt(exchanges: ParsedExchange[], maxChars = 13000): string {
  if (exchanges.length === 0) return "";
  // Prefer recent messages plus evenly sampled earlier pairs so the model sees full variety
  const selected: ParsedExchange[] = [];
  if (exchanges.length <= 160) {
    selected.push(...exchanges);
  } else {
    const recent = exchanges.slice(-90);
    const earlier = exchanges.slice(0, -90);
    const step = Math.max(1, Math.floor(earlier.length / 70));
    for (let i = 0; i < earlier.length && selected.length < 70; i += step) {
      selected.push(earlier[i]);
    }
    selected.push(...recent);
  }

  const out: string[] = [];
  let totalLen = 0;
  for (const ex of selected) {
    const line = `${ex.speaker}: ${ex.text}`;
    if (totalLen + line.length + 1 > maxChars) break;
    out.push(line);
    totalLen += line.length + 1;
  }
  return out.join("\n");
}

function buildDeterministicPlaybook(
  brandName: string,
  exchanges: ParsedExchange[],
  sourceLabel: string
): string {
  const bizReplies = exchanges.filter((e) => e.speaker === "EMPRESA" && e.text.length >= 12);
  const clientMsgs = exchanges.filter((e) => e.speaker === "CLIENTE" && e.text.length >= 8);

  const pairs: Array<{ q: string; a: string }> = [];
  for (let i = 0; i < exchanges.length - 1 && pairs.length < 10; i++) {
    if (exchanges[i].speaker === "CLIENTE" && exchanges[i + 1].speaker === "EMPRESA") {
      pairs.push({ q: exchanges[i].text.slice(0, 160), a: exchanges[i + 1].text.slice(0, 260) });
    }
  }

  const sampleGreetings = bizReplies
    .filter((r) => /hola|buenas|buenos|bienvenid|gusto/i.test(r.text))
    .slice(0, 3)
    .map((r) => `- "${r.text.slice(0, 180)}"`);

  const lines: string[] = [
    `# ESTILO Y RESPUESTAS APRENDIDAS DE WHATSAPP — ${brandName.toUpperCase()}`,
    `> Generado desde: ${sourceLabel} (${exchanges.length} mensajes analizados: ${clientMsgs.length} de clientes, ${bizReplies.length} de asesores).`,
    "",
    "## 1. Estilo de saludo y trato",
    ...(sampleGreetings.length > 0
      ? sampleGreetings
      : ["- Mantener un trato cordial, directo y orientado a ayudar al cliente rápidamente."]),
    "",
    "## 2. Ejemplos reales de preguntas y respuestas de nuestro equipo",
    ...(pairs.length > 0
      ? pairs.map((p, idx) => `${idx + 1}. **Cliente:** ${p.q}\n   **Respuesta equipo:** ${p.a}`)
      : ["- Aún no hay suficientes pares pregunta/respuesta; configura tu API Key de Gemini/OpenAI para una síntesis avanzada."]),
  ];

  return lines.join("\n");
}

async function synthesizePlaybookWithAi(params: {
  workspaceId: string;
  brandName: string;
  transcript: string;
  exchanges: ParsedExchange[];
  sourceLabel: string;
}): Promise<{ markdown: string; mode: string }> {
  const cfg = await getIntegrationSettings(params.workspaceId);

  const systemInstruction = `Eres un experto en operaciones comerciales y entrenamiento de agentes IA para empresas.
Tu trabajo es analizar conversaciones reales de WhatsApp entre clientes y el equipo humano de "${params.brandName}" y crear un MANUAL DE ESTILO Y RESPUESTAS EN MARKDOWN que el Agente IA 24/7 usará como guía exacta para responder igual que el equipo humano.

REGLAS ESTRICTAS:
- NO incluyas nombres personales, teléfonos, correos ni cédulas de clientes.
- Extrae únicamente patrones reales observables en los chats (no inventes políticas ni precios que no aparezcan).
- Redacta en español claro, estructurado y accionable en estas 5 secciones exactas:
  1. **Tono de voz, saludos y estilo de comunicación** (cómo saludan, nivel de cercanía, emojis, frases típicas)
  2. **Preguntas frecuentes y cómo respondemos** (pares Pregunta típica -> Respuesta recomendada)
  3. **Proceso de cotización, envíos y pagos** (qué datos piden, cómo explican pagos/envíos/tiempos)
  4. **Manejo de objeciones y casos especiales** (descuentos, cambios, disponibilidad, escalamiento a humano)
  5. **Reglas de oro de nuestro equipo** (qué hacer siempre y qué evitar)`;

  const userPrompt = `Analiza estas conversaciones reales de "${params.brandName}" (${params.sourceLabel}) y genera el manual completo en Markdown:

--- INICIO DE CHATS ANONIMIZADOS ---
${params.transcript}
--- FIN DE CHATS ---`;

  if (cfg.aiApiKey && cfg.aiProvider === "gemini") {
    try {
      const res = await callGeminiResilient({
        apiKey: cfg.aiApiKey,
        preferredModel: cfg.aiModel,
        systemInstruction,
        parts: [{ text: userPrompt }],
        temperature: 0.25,
        maxOutputTokens: 1800,
      });
      return { markdown: res.text, mode: `gemini (${res.modelUsed})` };
    } catch {
      // Fallback below
    }
  }

  if (cfg.aiApiKey && (cfg.aiProvider === "openai" || cfg.aiProvider === "openrouter")) {
    try {
      const endpoint =
        cfg.aiProvider === "openrouter"
          ? "https://openrouter.ai/api/v1/chat/completions"
          : "https://api.openai.com/v1/chat/completions";
      const headers: Record<string, string> = {
        Authorization: `Bearer ${cfg.aiApiKey}`,
        "Content-Type": "application/json",
      };
      if (cfg.aiProvider === "openrouter") {
        headers["HTTP-Referer"] = "https://impulsa-crm2.vercel.app";
        headers["X-Title"] = "impulsa CRM";
      }
      const res = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: cfg.aiModel || (cfg.aiProvider === "openrouter" ? "google/gemini-2.5-flash" : "gpt-4o-mini"),
          temperature: 0.25,
          messages: [
            { role: "system", content: systemInstruction },
            { role: "user", content: userPrompt },
          ],
        }),
      });
      const data = await res.json().catch(() => ({}));
      const text = String(data?.choices?.[0]?.message?.content || "").trim();
      if (res.ok && text) {
        return { markdown: text, mode: cfg.aiProvider };
      }
    } catch {
      // Fallback below
    }
  }

  return {
    markdown: buildDeterministicPlaybook(params.brandName, params.exchanges, params.sourceLabel),
    mode: "local-extractor",
  };
}

async function upsertLearnedKnowledgeDoc(workspaceId: string, markdown: string, fileName: string) {
  const existing = await prisma.knowledgeDocument.findFirst({
    where: { workspaceId, title: LEARNED_WHATSAPP_DOC_TITLE },
  });

  if (existing) {
    return prisma.knowledgeDocument.update({
      where: { id: existing.id },
      data: {
        category: LEARNED_WHATSAPP_CATEGORY,
        fileName,
        content: markdown,
        active: true,
      },
    });
  }

  return prisma.knowledgeDocument.create({
    data: {
      workspaceId,
      title: LEARNED_WHATSAPP_DOC_TITLE,
      category: LEARNED_WHATSAPP_CATEGORY,
      fileName,
      content: markdown,
      active: true,
    },
  });
}

export async function learnFromCrmConversations(workspaceId: string) {
  const company = await getCompanySettings(workspaceId);
  const conversations = await prisma.conversation.findMany({
    where: {
      workspaceId,
      channel: { in: ["WHATSAPP", "INSTAGRAM", "FACEBOOK"] },
    },
    orderBy: { lastMessageAt: "desc" },
    take: 60,
    include: {
      messages: {
        orderBy: { createdAt: "asc" },
        take: 25,
      },
    },
  });

  const exchanges: ParsedExchange[] = [];
  let conversationsUsed = 0;
  let humanRepliesCount = 0;

  for (const conv of conversations) {
    const hasHumanReply = conv.messages.some(
      (m) => m.direction === "OUTBOUND" && m.senderRole === "AGENT" && !isNoiseMessage(m.body)
    );
    if (!hasHumanReply) continue;
    conversationsUsed++;

    for (const m of conv.messages) {
      if (isNoiseMessage(m.body)) continue;
      if (m.direction === "INBOUND") {
        exchanges.push({ speaker: "CLIENTE", text: anonymizeText(m.body).slice(0, 420) });
      } else if (m.senderRole === "AGENT") {
        humanRepliesCount++;
        exchanges.push({ speaker: "EMPRESA", text: anonymizeText(m.body).slice(0, 420) });
      }
    }
  }

  if (humanRepliesCount === 0) {
    return {
      ok: false as const,
      error:
        "Aún no hay conversaciones con respuestas de asesores humanos en la Bandeja del CRM. Puedes subir un archivo .txt exportado desde WhatsApp en la tarjeta de al lado.",
    };
  }

  const transcript = sampleTranscriptForPrompt(exchanges);
  const sourceLabel = `${conversationsUsed} conversaciones del CRM (${humanRepliesCount} respuestas humanas)`;
  const { markdown, mode } = await synthesizePlaybookWithAi({
    workspaceId,
    brandName: company.brandName,
    transcript,
    exchanges,
    sourceLabel,
  });

  const doc = await upsertLearnedKnowledgeDoc(workspaceId, markdown, "aprendizaje-crm-whatsapp.md");

  await prisma.auditLog.create({
    data: {
      workspaceId,
      actorEmail: "ai-learner",
      actorRole: "SYSTEM",
      action: "AI_LEARNED_FROM_WHATSAPP",
      entityType: "KnowledgeDocument",
      entityId: doc.id,
      summary: `Agente IA entrenado desde ${sourceLabel} (${mode})`,
    },
  }).catch(() => {});

  return {
    ok: true as const,
    document: doc,
    stats: {
      conversationsUsed,
      humanRepliesCount,
      messagesAnalyzed: exchanges.length,
      mode,
    },
  };
}

export async function learnFromWhatsAppTxtExports(params: {
  workspaceId: string;
  files: Array<{ name: string; content: string }>;
  businessNameHint?: string;
}) {
  const company = await getCompanySettings(params.workspaceId);
  const effectiveHint = (params.businessNameHint || company.brandName || "").trim();

  const allExchanges: ParsedExchange[] = [];
  const allSenders = new Set<string>();
  let totalParsed = 0;

  for (const f of params.files) {
    const parsed = parseWhatsAppExportTxt(f.content, effectiveHint);
    allExchanges.push(...parsed.exchanges);
    totalParsed += parsed.totalLinesParsed;
    for (const s of parsed.detectedSenders) allSenders.add(s);
  }

  if (allExchanges.length < 2) {
    return {
      ok: false as const,
      error:
        "No se reconocieron mensajes válidos en el archivo .txt. Asegúrate de usar WhatsApp → Exportar chat → Sin archivos.",
    };
  }

  const transcript = sampleTranscriptForPrompt(allExchanges);
  const sourceLabel = `${params.files.length} archivo(s) .txt de WhatsApp (${totalParsed} mensajes)`;
  const { markdown, mode } = await synthesizePlaybookWithAi({
    workspaceId: params.workspaceId,
    brandName: company.brandName,
    transcript,
    exchanges: allExchanges,
    sourceLabel,
  });

  const doc = await upsertLearnedKnowledgeDoc(
    params.workspaceId,
    markdown,
    params.files.map((f) => f.name).join(", ").slice(0, 120)
  );

  await prisma.auditLog.create({
    data: {
      workspaceId: params.workspaceId,
      actorEmail: "ai-learner",
      actorRole: "SYSTEM",
      action: "AI_LEARNED_FROM_WHATSAPP_TXT",
      entityType: "KnowledgeDocument",
      entityId: doc.id,
      summary: `Agente IA entrenado desde ${sourceLabel} (${mode})`,
    },
  }).catch(() => {});

  return {
    ok: true as const,
    document: doc,
    stats: {
      filesCount: params.files.length,
      messagesAnalyzed: totalParsed,
      detectedSenders: Array.from(allSenders).slice(0, 8),
      mode,
    },
  };
}
