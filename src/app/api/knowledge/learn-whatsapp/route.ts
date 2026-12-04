import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveWorkspaceId, requireOwnerOrAdmin } from "@/lib/workspace";
import {
  LEARNED_WHATSAPP_DOC_TITLE,
  learnFromCrmConversations,
  learnFromWhatsAppTxtExports,
} from "@/lib/whatsapp-learner";

export async function GET() {
  const workspaceId = await getActiveWorkspaceId();
  if (workspaceId.startsWith("__")) {
    return NextResponse.json({ error: "Sin acceso activo a esta empresa." }, { status: 403 });
  }

  const [totalConversations, humanReplies, existingDoc] = await Promise.all([
    prisma.conversation.count({
      where: { workspaceId, channel: { in: ["WHATSAPP", "INSTAGRAM", "FACEBOOK"] } },
    }),
    prisma.message.count({
      where: {
        direction: "OUTBOUND",
        senderRole: "AGENT",
        conversation: {
          workspaceId,
          channel: { in: ["WHATSAPP", "INSTAGRAM", "FACEBOOK"] },
        },
      },
    }),
    prisma.knowledgeDocument.findFirst({
      where: { workspaceId, title: LEARNED_WHATSAPP_DOC_TITLE },
      select: { id: true, title: true, active: true, updatedAt: true, fileName: true },
    }),
  ]);

  return NextResponse.json({
    totalConversations,
    humanReplies,
    learnedDoc: existingDoc,
  });
}

export async function POST(req: NextRequest) {
  try {
    const guard = await requireOwnerOrAdmin();
    if (!guard.ok) {
      return NextResponse.json({ error: guard.error }, { status: guard.status });
    }
    const workspaceId = guard.workspaceId;
    const body = await req.json();
    const source = String(body.source || "crm_inbox");

    if (source === "whatsapp_txt") {
      const files: Array<{ name: string; content: string }> = Array.isArray(body.files)
        ? body.files
            .map((f: { name?: string; content?: string }) => ({
              name: String(f?.name || "chat-whatsapp.txt").slice(0, 100),
              content: String(f?.content || "").slice(0, 500_000),
            }))
            .filter((f: { content: string }) => f.content.trim().length > 10)
            .slice(0, 10)
        : [];

      if (files.length === 0) {
        return NextResponse.json(
          { error: "Sube al menos un archivo .txt exportado desde WhatsApp." },
          { status: 400 }
        );
      }

      const res = await learnFromWhatsAppTxtExports({
        workspaceId,
        files,
        businessNameHint: String(body.businessNameHint || ""),
      });

      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: 400 });
      }
      return NextResponse.json(res);
    }

    const res = await learnFromCrmConversations(workspaceId);
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return NextResponse.json(res);
  } catch (err) {
    console.error("Learn from WhatsApp error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error analizando conversaciones de WhatsApp." },
      { status: 500 }
    );
  }
}
