import { NextRequest, NextResponse } from "next/server";
import { getCompanySettings, getIntegrationSettings, prisma } from "@/lib/prisma";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { callGeminiResilient } from "@/lib/gemini";

interface WeeklyContentItem {
  id: string;
  day: string;
  time: string;
  format: string;
  title: string;
  hook: string;
  script: string;
  caption: string;
  cta: string;
  status: "BORRADOR" | "APROBADO" | "PUBLICADO";
}

const DAYS_OF_WEEK = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

function buildFallbackWeek(brandName: string, productNames: string[], goal: string): WeeklyContentItem[] {
  const p1 = productNames[0] || "nuestro servicio principal";
  const p2 = productNames[1] || "nuestras soluciones";
  return DAYS_OF_WEEK.map((day, idx) => ({
    id: `day_${idx + 1}_${Date.now()}`,
    day,
    time: idx < 5 ? "18:00" : "11:00",
    format: idx % 2 === 0 ? "Reel / Video corto" : "Carrusel / Post",
    title: `${day}: ${idx === 0 ? `Cómo aprovechar ${p1}` : idx === 6 ? `Resumen y promo en ${brandName}` : `Beneficio #${idx + 1} de ${p2}`}`,
    hook: `¿Sabías esto antes de elegir ${p1}?`,
    script: `Escena 1 (0-3s): Gancho directo sobre ${goal || p1}.\nEscena 2 (3-15s): Muestra cómo ${brandName} resuelve el problema paso a paso.\nEscena 3 (15-25s): Prueba social o beneficio clave y llamado a la acción.`,
    caption: `En ${brandName} te ayudamos con ${p1}. ${goal ? `Enfoque: ${goal}. ` : ""}Escríbenos por WhatsApp para cotizar hoy mismo.`,
    cta: "Envíanos un mensaje directo o WhatsApp",
    status: "BORRADOR",
  }));
}

export async function POST(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    if (workspaceId.startsWith("__")) {
      return NextResponse.json({ error: "Inicia sesión en una empresa activa." }, { status: 403 });
    }

    const body = await req.json();
    const action = String(body.action || "");

    if (action === "generate_week") {
      const goal = String(body.goal || "Aumentar ventas y consultas por WhatsApp").trim();
      const tone = String(body.tone || "Profesional, cercano y directo").trim();

      const [company, cfg, products] = await Promise.all([
        getCompanySettings(workspaceId),
        getIntegrationSettings(workspaceId),
        prisma.product.findMany({ where: { workspaceId, active: true }, take: 15 }),
      ]);

      const productNames = products.map((p) => p.name);
      const catalogSummary =
        products.length > 0
          ? products.map((p) => `- ${p.name} (${p.category})`).join("\n")
          : "(Sin productos aún: usa enfoque general del negocio)";

      const prompt = `Eres el director de contenido de "${company.brandName}".
Objetivo semanal: ${goal}
Tono: ${tone}
Productos/Servicios reales:
${catalogSummary}

Genera exactamente 7 publicaciones (Lunes a Domingo) en formato JSON array válido, sin texto extra ni markdown:
[
  {
    "day": "Lunes",
    "time": "18:00",
    "format": "Reel / Video corto",
    "title": "...",
    "hook": "...",
    "script": "...",
    "caption": "...",
    "cta": "..."
  }
]`;

      let items: WeeklyContentItem[] | null = null;
      if (cfg.aiApiKey) {
        try {
          let raw = "";
          if (cfg.aiProvider === "gemini") {
            const r = await callGeminiResilient({
              apiKey: cfg.aiApiKey,
              preferredModel: cfg.aiModel,
              parts: [{ text: prompt }],
              temperature: 0.5,
              maxOutputTokens: 2048,
            });
            raw = r.text;
          } else if (cfg.aiProvider === "openrouter" || cfg.aiProvider === "openai") {
            const url =
              cfg.aiProvider === "openrouter"
                ? "https://openrouter.ai/api/v1/chat/completions"
                : "https://api.openai.com/v1/chat/completions";
            const r = await fetch(url, {
              method: "POST",
              headers: {
                Authorization: `Bearer ${cfg.aiApiKey}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                model: cfg.aiModel || (cfg.aiProvider === "openrouter" ? "google/gemini-2.5-flash" : "gpt-4o-mini"),
                messages: [{ role: "user", content: prompt }],
                temperature: 0.5,
              }),
            });
            const d = await r.json();
            raw = d?.choices?.[0]?.message?.content || "";
          }
          const match = raw.match(/\[[\s\S]*\]/);
          if (match) {
            const parsed = JSON.parse(match[0]);
            if (Array.isArray(parsed) && parsed.length > 0) {
              items = parsed.slice(0, 7).map((it, idx) => ({
                id: `day_${idx + 1}_${Date.now()}`,
                day: String(it.day || DAYS_OF_WEEK[idx] || `Día ${idx + 1}`),
                time: String(it.time || "18:00"),
                format: String(it.format || "Reel / Video corto"),
                title: String(it.title || `Publicación ${idx + 1}`),
                hook: String(it.hook || ""),
                script: String(it.script || ""),
                caption: String(it.caption || ""),
                cta: String(it.cta || ""),
                status: "BORRADOR",
              }));
            }
          }
        } catch {
          // Fallback below
        }
      }

      return NextResponse.json({
        ok: true,
        items: items || buildFallbackWeek(company.brandName, productNames, goal),
      });
    }

    if (action === "publish_social") {
      if (body.approved !== true) {
        return NextResponse.json(
          { error: "Debes aprobar la publicación antes de enviarla a redes." },
          { status: 400 }
        );
      }

      const message = String(body.caption || "").trim();
      const target = String(body.target || "facebook");
      const imageUrl = String(body.imageUrl || "").trim();
      if (!message) {
        return NextResponse.json({ error: "El texto (caption) no puede estar vacío." }, { status: 400 });
      }

      const cfg = await getIntegrationSettings(workspaceId);
      const token = (cfg.metaPageAccessToken || cfg.metaAccessToken || "").trim();
      if (!token || !cfg.metaPageId) {
        return NextResponse.json(
          { error: "Configura tu Facebook Page ID y Token de Meta en Conexiones y empresa." },
          { status: 400 }
        );
      }

      const publishedTo: string[] = [];

      if (target === "facebook" || target === "both") {
        const fbRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.metaPageId)}/feed`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message, access_token: token }),
        });
        const fbData = await fbRes.json();
        if (!fbRes.ok) {
          return NextResponse.json(
            { error: fbData?.error?.message || "Facebook rechazó la publicación." },
            { status: 400 }
          );
        }
        publishedTo.push("Facebook");
      }

      if ((target === "instagram" || target === "both") && cfg.metaIgAccountId && imageUrl) {
        const igCreate = await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.metaIgAccountId)}/media`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ image_url: imageUrl, caption: message, access_token: token }),
          }
        );
        const igCreated = await igCreate.json();
        if (igCreate.ok && igCreated.id) {
          await fetch(
            `https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.metaIgAccountId)}/media_publish`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ creation_id: igCreated.id, access_token: token }),
            }
          );
          publishedTo.push("Instagram");
        }
      }

      await prisma.auditLog.create({
        data: {
          workspaceId,
          actorEmail: "content-studio",
          actorRole: "OWNER",
          action: "SOCIAL_POST_PUBLISHED",
          entityType: "SocialPost",
          entityId: String(body.id || ""),
          summary: `Publicación aprobada enviada a ${publishedTo.join(" + ") || "Facebook"}`,
        },
      });

      return NextResponse.json({
        ok: true,
        message: `✅ Publicado en ${publishedTo.join(" + ") || "Facebook"}.`,
      });
    }

    return NextResponse.json({ error: "Acción no válida." }, { status: 400 });
  } catch (err) {
    console.error("Weekly content error:", err);
    return NextResponse.json({ error: "Error procesando contenido semanal." }, { status: 500 });
  }
}
