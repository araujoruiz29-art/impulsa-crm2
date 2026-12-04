import { NextRequest, NextResponse } from "next/server";
import { getCompanySettings, prisma } from "@/lib/prisma";
import { getActiveWorkspaceId } from "@/lib/workspace";

export const QUICK_REPLIES_DOC_TITLE = "__QUICK_REPLIES__";
export const QUICK_REPLIES_CATEGORY = "__SYSTEM_QUICK_REPLIES__";

export interface QuickReplyItem {
  id: string;
  cmd: string;
  label: string;
  text: string;
}

function normalizeCmd(raw: string): string {
  const clean = raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_-]/g, "");
  return `/${clean || "atajo"}`;
}

async function buildDefaultQuickReplies(workspaceId: string): Promise<QuickReplyItem[]> {
  const company = await getCompanySettings(workspaceId);
  const brand = company.brandName || "nuestra empresa";
  return [
    {
      id: "def_sinpe",
      cmd: "/sinpe",
      label: "Datos de SINPE Móvil",
      text: company.sinpePhone
        ? `📲 Puedes realizar tu SINPE Móvil al número *${company.sinpePhone}* (${brand}). Apenas lo realices nos envías el comprobante por aquí para confirmar tu pedido ✅`
        : `📲 Con gusto te comparto nuestros datos de SINPE Móvil y transferencia bancaria de ${brand}. ¿A nombre de quién emitimos tu pedido?`,
    },
    {
      id: "def_ubicacion",
      cmd: "/ubicacion",
      label: "Ubicación y contacto",
      text: company.address
        ? `📍 Estamos ubicados en: ${company.address}.${company.whatsapp ? ` Tel/WhatsApp: ${company.whatsapp}.` : ""} ¡Será un gusto atenderte!`
        : `📍 Con gusto te comparto nuestra ubicación y horarios de atención en ${brand}. ¿En qué zona te encuentras?`,
    },
    {
      id: "def_envios",
      cmd: "/envios",
      label: "Envíos a todo el país",
      text: `📦 Realizamos envíos seguros a todo el país. Para coordinar tu envío solo compárteme: nombre completo, teléfono y dirección exacta.`,
    },
    {
      id: "def_horario",
      cmd: "/horario",
      label: "Horario de atención",
      text: `🕒 Con gusto te atendemos en ${brand}. Déjanos tu consulta o el producto/servicio que buscas y un asesor te confirma hoy mismo.`,
    },
    {
      id: "def_cotizar",
      cmd: "/cotizar",
      label: "Pedir datos para Proforma PDF",
      text: `📄 Para prepararte tu Factura Proforma PDF oficial, indícame por favor: nombre o empresa, producto/servicio, cantidad y si prefieres recibirla por WhatsApp o correo.`,
    },
    {
      id: "def_gracias",
      cmd: "/gracias",
      label: "Cierre amable",
      text: `¡Muchísimas gracias por tu confianza en ${brand}! 🙌 Cualquier consulta adicional estamos para servirte.`,
    },
  ];
}

async function loadQuickReplies(workspaceId: string): Promise<{ docId: string | null; items: QuickReplyItem[] }> {
  const doc = await prisma.knowledgeDocument.findFirst({
    where: {
      workspaceId,
      title: QUICK_REPLIES_DOC_TITLE,
      category: QUICK_REPLIES_CATEGORY,
    },
  });

  if (doc) {
    try {
      const parsed = JSON.parse(doc.content);
      if (Array.isArray(parsed)) {
        return { docId: doc.id, items: parsed };
      }
    } catch {
      // fall back to defaults
    }
  }

  return { docId: doc?.id || null, items: await buildDefaultQuickReplies(workspaceId) };
}

async function saveQuickReplies(workspaceId: string, docId: string | null, items: QuickReplyItem[]) {
  const content = JSON.stringify(items);
  if (docId) {
    await prisma.knowledgeDocument.update({
      where: { id: docId },
      data: { content, active: false },
    });
  } else {
    await prisma.knowledgeDocument.create({
      data: {
        workspaceId,
        title: QUICK_REPLIES_DOC_TITLE,
        category: QUICK_REPLIES_CATEGORY,
        fileName: "quick-replies.json",
        content,
        active: false,
      },
    });
  }
}

export async function GET() {
  const workspaceId = await getActiveWorkspaceId();
  if (workspaceId.startsWith("__")) {
    return NextResponse.json({ error: "Sin acceso activo a esta empresa." }, { status: 403 });
  }
  const { items } = await loadQuickReplies(workspaceId);
  return NextResponse.json({ quickReplies: items });
}

export async function POST(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    if (workspaceId.startsWith("__")) {
      return NextResponse.json({ error: "Sin acceso activo a esta empresa." }, { status: 403 });
    }
    const body = await req.json();
    const cmd = normalizeCmd(String(body.cmd || ""));
    const label = String(body.label || "").trim().slice(0, 80);
    const text = String(body.text || "").trim().slice(0, 2000);

    if (!label || !text) {
      return NextResponse.json(
        { error: "El título y el mensaje de la respuesta rápida son obligatorios." },
        { status: 400 }
      );
    }

    const { docId, items } = await loadQuickReplies(workspaceId);
    const newItem: QuickReplyItem = {
      id: `qr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      cmd,
      label,
      text,
    };
    const next = [newItem, ...items];
    await saveQuickReplies(workspaceId, docId, next);
    return NextResponse.json({ quickReply: newItem, quickReplies: next }, { status: 201 });
  } catch (err) {
    console.error("Create quick reply error:", err);
    return NextResponse.json({ error: "No se pudo guardar la respuesta rápida." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    if (workspaceId.startsWith("__")) {
      return NextResponse.json({ error: "Sin acceso activo a esta empresa." }, { status: 403 });
    }
    const body = await req.json();
    const id = String(body.id || "").trim();
    const cmd = normalizeCmd(String(body.cmd || ""));
    const label = String(body.label || "").trim().slice(0, 80);
    const text = String(body.text || "").trim().slice(0, 2000);

    if (!id || !label || !text) {
      return NextResponse.json({ error: "Faltan datos obligatorios." }, { status: 400 });
    }

    const { docId, items } = await loadQuickReplies(workspaceId);
    const next = items.map((it) => (it.id === id ? { ...it, cmd, label, text } : it));
    await saveQuickReplies(workspaceId, docId, next);
    return NextResponse.json({ quickReplies: next });
  } catch (err) {
    console.error("Update quick reply error:", err);
    return NextResponse.json({ error: "No se pudo actualizar la respuesta rápida." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    if (workspaceId.startsWith("__")) {
      return NextResponse.json({ error: "Sin acceso activo a esta empresa." }, { status: 403 });
    }
    const { searchParams } = new URL(req.url);
    const id = String(searchParams.get("id") || "").trim();
    if (!id) {
      return NextResponse.json({ error: "Falta el id de la respuesta rápida." }, { status: 400 });
    }

    const { docId, items } = await loadQuickReplies(workspaceId);
    const next = items.filter((it) => it.id !== id);
    await saveQuickReplies(workspaceId, docId, next);
    return NextResponse.json({ ok: true, quickReplies: next });
  } catch (err) {
    console.error("Delete quick reply error:", err);
    return NextResponse.json({ error: "No se pudo eliminar la respuesta rápida." }, { status: 500 });
  }
}
