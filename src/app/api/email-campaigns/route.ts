import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { sendCorporateEmail } from "@/lib/email";
import { renderTemplateVariables } from "@/lib/crm-enterprise";

export async function GET() {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const campaigns = await prisma.emailCampaign.findMany({
      where: { workspaceId },
      include: {
        template: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ campaigns });
  } catch (err) {
    console.error("GET /api/email-campaigns error:", err);
    return NextResponse.json({ error: "Error cargando campañas de correo." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    const body = await req.json();
    const name = String(body.name || "").trim();
    const subject = String(body.subject || "").trim();
    const bodyHtml = String(body.bodyHtml || "").trim();
    const targetStage = String(body.targetStage || "ALL").trim();
    const targetSegment = String(body.targetSegment || "ALL").trim();
    const sendNow = Boolean(body.sendNow);

    if (!name || !subject || !bodyHtml) {
      return NextResponse.json(
        { error: "Nombre, asunto y mensaje son obligatorios." },
        { status: 400 }
      );
    }

    // Find eligible recipients with email and not opted-out
    const recipients = await prisma.client.findMany({
      where: {
        workspaceId,
        optOut: false,
        email: { not: "" },
        ...(targetStage !== "ALL" ? { stage: targetStage } : {}),
        ...(targetSegment !== "ALL"
          ? { account: { segment: targetSegment } }
          : {}),
      },
      include: {
        account: { select: { name: true, segment: true } },
      },
      take: 100,
    });

    let sentCount = 0;
    let failedCount = 0;

    if (sendNow) {
      for (const r of recipients) {
        const vars = {
          nombre: r.contactName || r.company || "Cliente",
          empresa: r.account?.name || r.company || "",
          etapa: r.stage,
          asesor: r.assignedTo || "Equipo Comercial",
        };
        const renderedSubject = renderTemplateVariables(subject, vars);
        const renderedBody = renderTemplateVariables(bodyHtml, vars);
        try {
          const res = await sendCorporateEmail({
            workspaceId,
            to: r.email,
            subject: renderedSubject,
            text: renderedBody.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
            html: renderedBody,
          });
          if (res.ok) sentCount++;
          else failedCount++;
        } catch {
          failedCount++;
        }
      }
    }

    const campaign = await prisma.emailCampaign.create({
      data: {
        workspaceId,
        name,
        templateId: body.templateId ? String(body.templateId) : null,
        subject,
        bodyHtml,
        targetStage,
        targetSegment,
        status: sendNow ? "ENVIADA" : "BORRADOR",
        totalRecipients: recipients.length,
        sentCount,
        failedCount,
        sentAt: sendNow ? new Date() : null,
      },
    });

    if (body.templateId) {
      await prisma.emailTemplate
        .update({
          where: { id: String(body.templateId) },
          data: { usageCount: { increment: 1 } },
        })
        .catch(() => {});
    }

    return NextResponse.json({ campaign, recipientsMatched: recipients.length }, { status: 201 });
  } catch (err) {
    console.error("POST /api/email-campaigns error:", err);
    return NextResponse.json({ error: "No se pudo crear o enviar la campaña." }, { status: 500 });
  }
}
