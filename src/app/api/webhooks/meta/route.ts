import { NextRequest, NextResponse } from "next/server";
import { getIntegrationSettings, prisma } from "@/lib/prisma";
import {
  fetchMetaLeadDetails,
  fetchMetaSocialProfile,
  replyToMetaComment,
  sendMetaSocialMessage,
  sendWhatsAppCloudMessage,
  verifyMetaWebhookSignature,
} from "@/lib/meta";
import { normalizeCRPhone } from "@/lib/format";
import { buildRecentConversationHistory, runTriggerAutomations } from "@/lib/automations";
import { downloadAndTranscribeMetaAudio } from "@/lib/audio";
import { generateAiReply, qualifyLeadAndNotifySeller } from "@/lib/ai-agent";
import { downloadMetaWhatsAppImage, identifyShoeAndFetchLiveStock } from "@/lib/vision-stock";
import {
  findOrCreateWhatsAppClient,
  findOrCreateWhatsAppConversation,
  mergeDuplicateWhatsAppThreads,
} from "@/lib/conversation-merge";
import { syncCrmFromConversation } from "@/lib/crm-autopilot";
import { pickNextRoundRobinAgent } from "@/lib/round-robin";

// Official Meta Webhook Verification (GET) - Multi-tenant across all workspaces
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token") || "";
  const challenge = searchParams.get("hub.challenge");

  if (mode === "subscribe" && token && challenge) {
    const matched = await prisma.integrationSettings.findFirst({
      where: { metaVerifyToken: token },
      select: { id: true },
    });
    if (matched) {
      return new NextResponse(challenge, { status: 200 });
    }
  }
  return NextResponse.json({ error: "Token de verificación Meta inválido." }, { status: 403 });
}

// Official Meta Webhook Receiver (Multi-tenant: routes by phone_number_id / page_id)
export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const payload = JSON.parse(rawBody);
    const entries = Array.isArray(payload.entry) ? payload.entry : [];

    // Strict multi-tenant routing: resolve target workspace from Meta phone_number_id or Page/IG entry.id
    // NEVER fall back to "default" — if no active company owns this channel, ignore safely (HTTP 200).
    let targetWorkspaceId: string | null = null;
    const firstPhoneId = entries[0]?.changes?.[0]?.value?.metadata?.phone_number_id;
    const firstEntryId = entries[0]?.id ? String(entries[0].id) : "";
    if (firstPhoneId) {
      const matched = await prisma.integrationSettings.findFirst({
        where: { metaPhoneNumberId: String(firstPhoneId) },
        select: { id: true },
      });
      if (matched) targetWorkspaceId = matched.id;
    } else if (firstEntryId) {
      const matchedSocial = await prisma.integrationSettings.findFirst({
        where: {
          OR: [{ metaPageId: firstEntryId }, { metaIgAccountId: firstEntryId }],
        },
        select: { id: true },
      });
      if (matchedSocial) targetWorkspaceId = matchedSocial.id;
    }

    if (!targetWorkspaceId) {
      return NextResponse.json({ ok: true, ignored: true, reason: "workspace_not_connected" });
    }

    const activeCompany = await prisma.companySettings.findUnique({
      where: { id: targetWorkspaceId },
      select: { id: true, active: true },
    });
    if (!activeCompany || !activeCompany.active) {
      return NextResponse.json({ ok: true, ignored: true, reason: "workspace_inactive" });
    }

    const cfg = await getIntegrationSettings(targetWorkspaceId);
    const sig = req.headers.get("x-hub-signature-256");

    if (!verifyMetaWebhookSignature(rawBody, sig, cfg.metaAppSecret)) {
      return NextResponse.json({ error: "Firma X-Hub-Signature-256 inválida." }, { status: 401 });
    }

    for (const entry of entries) {
      // 1. WhatsApp Cloud API & Leadgen changes
      const changes = Array.isArray(entry.changes) ? entry.changes : [];
      for (const change of changes) {
        const value = change.value || {};
        let wsId = targetWorkspaceId;
        if (value.metadata?.phone_number_id) {
          const m = await prisma.integrationSettings.findFirst({
            where: { metaPhoneNumberId: String(value.metadata.phone_number_id) },
            select: { id: true },
          });
          if (m) wsId = m.id;
        }
        const wsCfg = wsId === targetWorkspaceId ? cfg : await getIntegrationSettings(wsId);

        // 0. WhatsApp Business Calling API (VoIP WebRTC signaling via Meta Webhook "calls" field)
        if (change.field === "calls" && Array.isArray(value.calls)) {
          const callContacts = Array.isArray(value.contacts) ? value.contacts : [];
          for (const callEv of value.calls) {
            const externalCallId = String(callEv.id || "").trim();
            if (!externalCallId) continue;
            const eventType = String(callEv.event || "").toLowerCase();
            const directionRaw = String(callEv.direction || "").toUpperCase();
            const fromPhone = normalizeCRPhone(String(callEv.from || ""));
            const toPhone = normalizeCRPhone(String(callEv.to || ""));
            const sdp = String(callEv.session?.sdp || "");
            const sdpType = String(callEv.session?.sdp_type || "").toLowerCase();

            if (eventType === "connect") {
              const existingCall = await prisma.whatsAppCall.findFirst({
                where: { workspaceId: wsId, externalCallId },
              });
              if (existingCall && sdpType === "answer" && sdp) {
                // Outbound call answered by customer -> store remote answer SDP so browser WebRTC completes handshake
                await prisma.whatsAppCall.update({
                  where: { id: existingCall.id },
                  data: { answerSdp: sdp, status: "ACTIVE", answeredAt: new Date() },
                });
              } else if (!existingCall) {
                // Inbound user-initiated call (FREE $0/min!)
                const matchedCt = callContacts.find(
                  (ct: { wa_id?: string }) => normalizeCRPhone(ct.wa_id || "") === fromPhone
                );
                const callerName =
                  String(matchedCt?.profile?.name || callContacts[0]?.profile?.name || fromPhone || "Cliente WhatsApp");
                const linkedClient = fromPhone
                  ? await findOrCreateWhatsAppClient(wsId, fromPhone, callerName).catch(() => null)
                  : null;
                await prisma.whatsAppCall.create({
                  data: {
                    workspaceId: wsId,
                    externalCallId,
                    direction: directionRaw === "BUSINESS_INITIATED" ? "OUTBOUND" : "INBOUND",
                    status: "RINGING",
                    fromPhone,
                    toPhone,
                    callerName: linkedClient?.company || callerName,
                    clientId: linkedClient?.id || null,
                    offerSdp: sdp,
                  },
                });
              }
            } else if (eventType === "terminate") {
              const existingCall = await prisma.whatsAppCall.findFirst({
                where: { workspaceId: wsId, externalCallId },
              });
              if (existingCall) {
                const dur =
                  Number(callEv.duration) ||
                  (existingCall.answeredAt
                    ? Math.max(1, Math.round((Date.now() - existingCall.answeredAt.getTime()) / 1000))
                    : 0);
                const nextStatus =
                  existingCall.status === "RINGING" && dur === 0
                    ? "MISSED"
                    : existingCall.status === "REJECTED"
                    ? "REJECTED"
                    : "ENDED";
                await prisma.whatsAppCall.update({
                  where: { id: existingCall.id },
                  data: { status: nextStatus, durationSeconds: dur, endedAt: new Date() },
                });
                if (existingCall.clientId) {
                  await prisma.activity
                    .create({
                      data: {
                        workspaceId: wsId,
                        clientId: existingCall.clientId,
                        type: "LLAMADA",
                        title:
                          nextStatus === "MISSED"
                            ? `📵 Llamada perdida de WhatsApp (${existingCall.callerName})`
                            : `📞 Llamada VoIP WhatsApp (${existingCall.direction === "INBOUND" ? "Entrante" : "Saliente"} · ${dur}s)`,
                        description: `Teléfono: ${existingCall.fromPhone || existingCall.toPhone}`,
                        completed: true,
                      },
                    })
                    .catch(() => {});
                }
              }
            }
          }
        }

        // A. WhatsApp inbound messages
        if (change.field === "messages" && Array.isArray(value.messages)) {
          const contacts = Array.isArray(value.contacts) ? value.contacts : [];
          for (const msg of value.messages) {
            const from = normalizeCRPhone(msg.from || "");
            if (!from) continue;

            // Skip duplicate Meta webhook retries for the exact same WhatsApp message ID
            if (msg.id) {
              const dupMsg = await prisma.message.findFirst({
                where: { externalMessageId: String(msg.id) },
                select: { id: true },
              });
              if (dupMsg) continue;
            }

            // Handle emoji reactions cleanly without creating empty chats or triggering AI
            if (msg.type === "reaction") {
              const emoji = String(msg.reaction?.emoji || "").trim();
              if (!emoji) continue; // User removed a reaction
              const existingConv = await prisma.conversation.findFirst({
                where: {
                  workspaceId: wsId,
                  channel: "WHATSAPP",
                  externalId: { in: [from, from.startsWith("506") ? from.slice(3) : from] },
                },
                orderBy: { createdAt: "asc" },
              });
              if (existingConv) {
                const reactionText = `Reaccionó ${emoji}`;
                await prisma.message.create({
                  data: {
                    conversationId: existingConv.id,
                    direction: "INBOUND",
                    senderName: contacts[0]?.profile?.name || existingConv.subject || from,
                    senderRole: "CLIENT",
                    body: reactionText,
                    externalMessageId: msg.id || "",
                    status: "DELIVERED",
                  },
                });
                await prisma.conversation.update({
                  where: { id: existingConv.id },
                  data: {
                    lastMessageAt: new Date(),
                    lastMessagePreview: reactionText,
                  },
                });
              }
              continue;
            }

            const matchedContact = contacts.find(
              (ct: { wa_id?: string }) => normalizeCRPhone(ct.wa_id || "") === from
            );
            const profileName = matchedContact?.profile?.name || contacts[0]?.profile?.name || from;
            const isAudio = msg.type === "audio" && msg.audio?.id;
            const isImage = msg.type === "image" && msg.image?.id;

            let bodyText =
              msg.text?.body ||
              msg.image?.caption ||
              msg.video?.caption ||
              msg.document?.caption ||
              msg.button?.text ||
              msg.interactive?.button_reply?.title ||
              msg.interactive?.list_reply?.title ||
              "";

            if (!bodyText) {
              if (msg.type === "document") {
                bodyText = `📄 Documento recibido: ${msg.document?.filename || "archivo"}`;
              } else if (msg.type === "video") {
                bodyText = "🎥 Video recibido";
              } else if (msg.type === "sticker") {
                bodyText = "😊 Sticker recibido";
              } else if (msg.type === "location" && msg.location) {
                bodyText = `📍 Ubicación: https://maps.google.com/?q=${msg.location.latitude},${msg.location.longitude}`;
              } else {
                bodyText = `[Archivo ${msg.type || "multimedia"}]`;
              }
            }

            let rawTextForAi = bodyText;
            let autoVisionReply = "";
            if (isAudio) {
              const audioRes = await downloadAndTranscribeMetaAudio(String(msg.audio.id));
              rawTextForAi = audioRes.transcript;
              bodyText = `🎤 [Nota de voz transcrita (${audioRes.provider})]:\n${audioRes.transcript}`;
            } else if (isImage && Boolean(process.env.EXTERNAL_STORE_BASE_URL)) {
              const img = await downloadMetaWhatsAppImage(String(msg.image.id));
              if (img) {
                const stockRes = await identifyShoeAndFetchLiveStock({
                  imageBytes: img.bytes,
                  mimeType: img.mimeType,
                  hintText: msg.image?.caption || "",
                });
                autoVisionReply = stockRes.whatsappReply;
                rawTextForAi = `Foto de producto enviada por cliente. ${
                  stockRes.bestMatch
                    ? `Producto identificado: ${stockRes.bestMatch.name} (${stockRes.bestMatch.sku}) - Precio ${stockRes.bestMatch.priceText}`
                    : stockRes.vision.visualSummary
                }`;
                bodyText = `📷 [Foto analizada por IA Visual]: ${
                  stockRes.bestMatch ? stockRes.bestMatch.name : stockRes.vision.visualSummary
                }${msg.image?.caption ? `\nTexto cliente: ${msg.image.caption}` : ""}`;
              }
            }

            const client = await findOrCreateWhatsAppClient(wsId, from, profileName);
            const conv = await findOrCreateWhatsAppConversation(
              wsId,
              from,
              profileName,
              client.id,
              bodyText
            );

            // #7 Meta 2026 BSUID & Username + #4 Round-Robin Assignment & SLA firstInboundAt
            const rawBsuid = String(
              (matchedContact as { user_id?: string; bsuid?: string } | undefined)?.bsuid ||
                (matchedContact as { user_id?: string } | undefined)?.user_id ||
                msg.from_user_id ||
                ""
            ).trim();
            const rawWaUsername = String(
              (matchedContact as { profile?: { username?: string } } | undefined)?.profile?.username || ""
            ).trim();
            if (rawBsuid || rawWaUsername) {
              await prisma.client
                .update({
                  where: { id: client.id },
                  data: {
                    ...(rawBsuid ? { bsuid: rawBsuid } : {}),
                    ...(rawWaUsername ? { whatsappUsername: rawWaUsername } : {}),
                  },
                })
                .catch(() => {});
            }
            if (!conv.firstInboundAt || !conv.assignedAgentName || rawBsuid) {
              const rr = !conv.assignedAgentName ? await pickNextRoundRobinAgent(wsId) : null;
              await prisma.conversation
                .update({
                  where: { id: conv.id },
                  data: {
                    ...(!conv.firstInboundAt ? { firstInboundAt: new Date() } : {}),
                    ...(rr ? { assignedUserId: rr.userId, assignedAgentName: rr.agentName } : {}),
                    ...(rawBsuid ? { bsuid: rawBsuid } : {}),
                  },
                })
                .catch(() => {});
              if (rr) {
                await prisma.client
                  .update({ where: { id: client.id }, data: { assignedTo: rr.agentName } })
                  .catch(() => {});
              }
            }

            await prisma.message.create({
              data: {
                conversationId: conv.id,
                direction: "INBOUND",
                senderName: profileName,
                senderRole: "CLIENT",
                body: bodyText,
                externalMessageId: msg.id || "",
                status: "DELIVERED",
              },
            });

            // Re-check for any concurrent duplicate threads created in the same millisecond
            await mergeDuplicateWhatsAppThreads(wsId).catch(() => {});
            const canonicalConv =
              (await prisma.conversation.findFirst({
                where: { workspaceId: wsId, channel: "WHATSAPP", externalId: from },
                orderBy: { createdAt: "asc" },
              })) || conv;
            const targetClientId = canonicalConv.clientId || client.id;
            const targetClient =
              targetClientId === client.id
                ? client
                : (await prisma.client.findUnique({ where: { id: targetClientId } })) || client;

            // Auto-stop any active 1-7-90 follow-up sequence since the customer replied!
            await prisma.sequenceEnrollment
              .updateMany({
                where: {
                  workspaceId: wsId,
                  clientId: targetClientId,
                  status: "ACTIVA",
                },
                data: { status: "DETENIDA_RESPUESTA" },
              })
              .catch(() => {});

            // 1. Coworkers / Agents / Suppliers (INTERNO / PROVEEDOR): NEVER trigger AI, Alerts, or Kanban autopilot
            const isExcludedFromAi = targetClient.contactType !== "CLIENTE";
            if (isExcludedFromAi) {
              if (canonicalConv.aiEnabled) {
                await prisma.conversation.update({
                  where: { id: canonicalConv.id },
                  data: { aiEnabled: false },
                });
              }
              continue;
            }

            // 2. "IA solo para Clientes Nuevos": skip auto-reply if client is already past NUEVO stage
            const skipAiForExistingClient =
              Boolean(wsCfg.aiOnlyNewClients) && targetClient.stage !== "NUEVO";

            await qualifyLeadAndNotifySeller({
              clientId: targetClientId,
              conversationId: canonicalConv.id,
              messageBody: rawTextForAi,
              isAudio: Boolean(isAudio),
            });

            const freshAiConv = autoVisionReply
              ? await prisma.conversation.findUnique({
                  where: { id: canonicalConv.id },
                  select: { aiEnabled: true },
                })
              : null;

            if (
              autoVisionReply &&
              freshAiConv?.aiEnabled &&
              !wsCfg.aiGlobalPaused &&
              !skipAiForExistingClient
            ) {
              const waRes = await sendWhatsAppCloudMessage({
                workspaceId: wsId,
                to: from,
                text: autoVisionReply,
              });
              await prisma.message.create({
                data: {
                  conversationId: canonicalConv.id,
                  direction: "OUTBOUND",
                  senderName: "Agente Visual + Stock Web",
                  senderRole: "AI",
                  body: autoVisionReply,
                  status: waRes.simulated ? "SIMULATED" : waRes.ok ? "SENT" : "FAILED",
                },
              });
              await prisma.conversation.update({
                where: { id: canonicalConv.id },
                data: {
                  lastMessageAt: new Date(),
                  lastMessagePreview: autoVisionReply.slice(0, 140),
                },
              });
            } else if (!wsCfg.aiGlobalPaused && !skipAiForExistingClient) {
              await runTriggerAutomations("NEW_WHATSAPP_MESSAGE", {
                workspaceId: wsId,
                clientId: targetClientId,
                conversationId: canonicalConv.id,
                messageBody: rawTextForAi,
                channel: "WHATSAPP",
              });
            }

            // Silent CRM Autopilot: updates Kanban stage, tags, summary & Agenda tasks even in Manual Mode
            await syncCrmFromConversation(canonicalConv.id, wsId).catch((e) =>
              console.error("Silent CRM autopilot webhook error:", e)
            );
          }
        }

        // A2. WhatsApp Business App (Coexistence) outbound echoes sent from phone
        if (change.field === "smb_message_echoes" && Array.isArray(value.message_echoes)) {
          for (const msg of value.message_echoes) {
            const toPhone = normalizeCRPhone(String(msg.to || ""));
            if (!toPhone) continue;

            const echoId = String(msg.id || "").trim();
            if (echoId) {
              const dupEcho = await prisma.message.findFirst({
                where: { externalMessageId: echoId },
                select: { id: true },
              });
              if (dupEcho) continue;
            }

            let bodyText =
              msg.text?.body ||
              msg.image?.caption ||
              msg.video?.caption ||
              msg.document?.caption ||
              "";
            if (!bodyText) {
              if (msg.type === "image") bodyText = "📷 Imagen enviada";
              else if (msg.type === "audio") bodyText = "🎤 Audio enviado";
              else if (msg.type === "video") bodyText = "🎥 Video enviado";
              else if (msg.type === "document")
                bodyText = `📄 Documento enviado: ${msg.document?.filename || "archivo"}`;
              else if (msg.type === "sticker") bodyText = "😊 Sticker enviado";
              else bodyText = `[Mensaje ${msg.type || "enviado"} desde teléfono]`;
            }

            const client = await findOrCreateWhatsAppClient(wsId, toPhone, toPhone);
            const conv = await findOrCreateWhatsAppConversation(
              wsId,
              toPhone,
              client.company || toPhone,
              client.id,
              bodyText
            );

            await prisma.message.create({
              data: {
                conversationId: conv.id,
                direction: "OUTBOUND",
                senderName: "WhatsApp (Teléfono)",
                senderRole: "AGENT",
                body: bodyText,
                externalMessageId: echoId,
                status: "SENT",
              },
            });

            await prisma.conversation.update({
              where: { id: conv.id },
              data: {
                status: "ABIERTA",
                unreadCount: 0,
                lastMessageAt: new Date(),
                lastMessagePreview: bodyText.slice(0, 140),
                ...(!conv.firstAgentReplyAt ? { firstAgentReplyAt: new Date() } : {}),
              },
            });
          }
        }

        // B. Meta Lead Ads (Facebook / Instagram Forms)
        if (change.field === "leadgen" && value.leadgen_id) {
          let leadWsId = wsId;
          if (entry.id) {
            const pageMatch = await prisma.integrationSettings.findFirst({
              where: { metaPageId: String(entry.id) },
              select: { id: true },
            });
            if (pageMatch) leadWsId = pageMatch.id;
          }
          const leadCfg = leadWsId === wsId ? wsCfg : await getIntegrationSettings(leadWsId);
          const leadDetails = await fetchMetaLeadDetails(value.leadgen_id, leadCfg.metaAccessToken);
          const fields: Record<string, string> = {};
          if (leadDetails?.field_data) {
            for (const f of leadDetails.field_data) {
              fields[f.name] = Array.isArray(f.values) ? f.values[0] : "";
            }
          }
          const name = fields.full_name || fields.nombre || "Lead Meta Ads";
          const phone = normalizeCRPhone(fields.phone_number || fields.telefono || "");
          const email = fields.email || "";
          const companyName = fields.company_name || fields.empresa || name;

          const client = await prisma.client.create({
            data: {
              workspaceId: leadWsId,
              company: companyName,
              contactName: name,
              phone,
              whatsapp: phone,
              email,
              stage: "NUEVO",
              source: "META_ADS",
              metaLeadId: String(value.leadgen_id),
              metaCampaign: String(value.ad_id || "Meta Lead Ads"),
              notes: `Formulario Meta Lead Ads recibido (${JSON.stringify(fields)})`,
            },
          });

          const conv = await prisma.conversation.create({
            data: {
              workspaceId: leadWsId,
              channel: "WHATSAPP",
              externalId: phone || String(value.leadgen_id),
              subject: `Lead Meta Ads - ${companyName}`,
              clientId: client.id,
              unreadCount: 1,
              lastMessagePreview: `Nuevo lead de Meta Ads: ${name}`,
            },
          });

          await prisma.message.create({
            data: {
              conversationId: conv.id,
              direction: "INBOUND",
              senderName: name,
              senderRole: "CLIENT",
              body: `Nuevo formulario de Meta Lead Ads recibido.\nContacto: ${name}\nTel: ${phone}\nCorreo: ${email}`,
              status: "DELIVERED",
            },
          });

          await runTriggerAutomations("NEW_META_LEAD", {
            workspaceId: leadWsId,
            clientId: client.id,
            conversationId: conv.id,
            channel: "WHATSAPP",
          });
        }

        // C. Facebook Page Feed Comments & Instagram Comments Auto-Reply + Private DM + CRM Lead!
        const isFbComment =
          change.field === "feed" &&
          value.item === "comment" &&
          value.verb === "add" &&
          value.comment_id &&
          value.message;
        const isIgComment = change.field === "comments" && value.id && value.text;

        if (isFbComment || isIgComment) {
          let commentWsId = wsId;
          if (entry.id) {
            const matchWs = await prisma.integrationSettings.findFirst({
              where: {
                OR: [{ metaPageId: String(entry.id) }, { metaIgAccountId: String(entry.id) }],
              },
              select: { id: true },
            });
            if (matchWs) commentWsId = matchWs.id;
          }
          const cCfg = commentWsId === wsId ? wsCfg : await getIntegrationSettings(commentWsId);

          const commentId = String(isIgComment ? value.id : value.comment_id);
          const commentText = String(isIgComment ? value.text : value.message).trim();
          const commenterId = String(value.from?.id || commentId);
          const commenterName = String(
            value.from?.username
              ? `@${value.from.username}`
              : value.from?.name || (isIgComment ? "Usuario Instagram" : "Usuario Facebook")
          );
          const commentChannel: "INSTAGRAM" | "FACEBOOK" = isIgComment ? "INSTAGRAM" : "FACEBOOK";

          // Skip our own page/account replies & duplicate retries
          const isOwnReply =
            commenterId === cCfg.metaPageId ||
            commenterId === cCfg.metaIgAccountId ||
            commenterId === String(entry.id || "");
          if (!isOwnReply && commentText) {
            const dupComment = await prisma.message.findFirst({
              where: { externalMessageId: `comment:${commentId}` },
              select: { id: true },
            });
            if (!dupComment) {
              let cl = await prisma.client.findFirst({
                where: { workspaceId: commentWsId, code: commenterId },
              });
              if (!cl) {
                cl = await prisma.client.create({
                  data: {
                    workspaceId: commentWsId,
                    code: commenterId,
                    company: commenterName,
                    contactName: commenterName,
                    stage: "NUEVO",
                    source: commentChannel,
                    notes: `Comentario en ${commentChannel}: "${commentText}"`,
                  },
                });
              }

              let cConv = await prisma.conversation.findFirst({
                where: { workspaceId: commentWsId, channel: commentChannel, externalId: commenterId },
                orderBy: { createdAt: "asc" },
              });
              const previewText = `💬 [Comentario en publicación]: ${commentText}`;
              if (!cConv) {
                cConv = await prisma.conversation.create({
                  data: {
                    workspaceId: commentWsId,
                    channel: commentChannel,
                    externalId: commenterId,
                    subject: cl.company,
                    clientId: cl.id,
                    unreadCount: 1,
                    lastMessageAt: new Date(),
                    lastMessagePreview: previewText.slice(0, 140),
                  },
                });
              } else {
                cConv = await prisma.conversation.update({
                  where: { id: cConv.id },
                  data: {
                    unreadCount: { increment: 1 },
                    lastMessageAt: new Date(),
                    lastMessagePreview: previewText.slice(0, 140),
                  },
                });
              }

              await prisma.message.create({
                data: {
                  conversationId: cConv.id,
                  direction: "INBOUND",
                  senderName: commenterName,
                  senderRole: "CLIENT",
                  body: previewText,
                  externalMessageId: `comment:${commentId}`,
                  status: "DELIVERED",
                },
              });

              if (cl.contactType === "CLIENTE") {
                await qualifyLeadAndNotifySeller({
                  clientId: cl.id,
                  conversationId: cConv.id,
                  messageBody: commentText,
                  isAudio: false,
                });

                if (!cCfg.aiGlobalPaused && cConv.aiEnabled) {
                  const ai = await generateAiReply({
                    workspaceId: commentWsId,
                    userMessage: `Un cliente comentó en una publicación de ${commentChannel}: "${commentText}". Redacta un mensaje privado amable y breve resolviendo su consulta (precio, ubicación, WhatsApp o producto) e invitándolo a continuar por aquí o por WhatsApp.`,
                    channel: commentChannel,
                    clientName: commenterName,
                    clientCompany: cl.company,
                  });

                  const publicReplyText = `¡Hola ${commenterName}! 🙌 Te acabamos de enviar toda la información por mensaje privado 📩✅`;
                  const rep = await replyToMetaComment({
                    workspaceId: commentWsId,
                    commentId,
                    channel: commentChannel,
                    publicReplyText,
                    privateDmText: ai.reply,
                  });

                  await prisma.message.create({
                    data: {
                      conversationId: cConv.id,
                      direction: "OUTBOUND",
                      senderName: "Agente IA · Comentarios",
                      senderRole: "AI",
                      body: `📩 [Respuesta automática a comentario]:\n${ai.reply}`,
                      status: rep.ok ? "SENT" : "SIMULATED",
                    },
                  });
                }

                await syncCrmFromConversation(cConv.id, commentWsId).catch(() => {});
              }
            }
          }
        }
      }

      // 2. Facebook Messenger / Instagram DM messaging array (Multi-tenant by Page ID / IG ID)
      const messaging = Array.isArray(entry.messaging) ? entry.messaging : [];
      let msgWsId = targetWorkspaceId;
      if (messaging.length > 0 && entry.id) {
        const socialMatch = await prisma.integrationSettings.findFirst({
          where: {
            OR: [
              { metaPageId: String(entry.id) },
              { metaIgAccountId: String(entry.id) },
            ],
          },
          select: { id: true },
        });
        if (socialMatch) msgWsId = socialMatch.id;
      }
      const socialCfg =
        messaging.length > 0 ? await getIntegrationSettings(msgWsId) : null;
      const socialToken =
        (socialCfg?.metaPageAccessToken || socialCfg?.metaAccessToken || "").trim();

      for (const ev of messaging) {
        if (!ev.message && !ev.postback) continue;

        const channel: "INSTAGRAM" | "FACEBOOK" =
          payload.object === "instagram" ? "INSTAGRAM" : "FACEBOOK";

        // Deduplicate Meta retries (and messages already sent from CRM) by message mid
        const externalMid = String(ev.message?.mid || "");
        if (externalMid) {
          const dupSocial = await prisma.message.findFirst({
            where: { externalMessageId: externalMid },
            select: { id: true },
          });
          if (dupSocial) continue;
        }

        // Handle echo messages (replies sent from phone / Instagram / Messenger / Meta Business Suite)
        if (ev.message?.is_echo) {
          const recipientId = String(ev.recipient?.id || "").trim();
          if (!recipientId) continue;

          let echoText = String(ev.message?.text || "").trim();
          if (!echoText && Array.isArray(ev.message?.attachments) && ev.message.attachments.length > 0) {
            const attType = String(ev.message.attachments[0]?.type || "archivo");
            const mapType: Record<string, string> = {
              image: "📷 Imagen enviada",
              audio: "🎤 Audio enviado",
              video: "🎥 Video enviado",
              file: "📄 Archivo enviado",
              ig_reel: "🎬 Reel compartido",
              share: "🔗 Publicación compartida",
            };
            echoText = mapType[attType] || `[Archivo ${attType}]`;
          }
          if (!echoText) continue;

          let echoConv = await prisma.conversation.findFirst({
            where: { workspaceId: msgWsId, channel, externalId: recipientId },
            orderBy: { createdAt: "asc" },
          });

          if (!echoConv) {
            let echoClient = await prisma.client.findFirst({
              where: { workspaceId: msgWsId, code: recipientId },
            });
            if (!echoClient) {
              const echoProfile = await fetchMetaSocialProfile(
                recipientId,
                channel,
                socialToken,
                socialCfg?.metaPageId || undefined
              );
              const echoDisplayName =
                echoProfile?.name ||
                (channel === "INSTAGRAM"
                  ? `Instagram ${recipientId.slice(-4)}`
                  : `Messenger ${recipientId.slice(-4)}`);
              echoClient = await prisma.client.create({
                data: {
                  workspaceId: msgWsId,
                  code: recipientId,
                  company: echoDisplayName,
                  contactName: echoProfile?.username
                    ? `${echoDisplayName} (@${echoProfile.username})`
                    : echoDisplayName,
                  stage: "NUEVO",
                  source: channel,
                },
              });
            }
            echoConv = await prisma.conversation.create({
              data: {
                workspaceId: msgWsId,
                channel,
                externalId: recipientId,
                subject: echoClient.company,
                clientId: echoClient.id,
                status: "ABIERTA",
                unreadCount: 0,
                firstAgentReplyAt: new Date(),
                lastMessageAt: new Date(),
                lastMessagePreview: echoText.slice(0, 140),
              },
            });
          } else {
            await prisma.conversation.update({
              where: { id: echoConv.id },
              data: {
                status: "ABIERTA",
                unreadCount: 0,
                lastMessageAt: new Date(),
                lastMessagePreview: echoText.slice(0, 140),
                ...(!echoConv.firstAgentReplyAt ? { firstAgentReplyAt: new Date() } : {}),
              },
            });
          }

          await prisma.message.create({
            data: {
              conversationId: echoConv.id,
              direction: "OUTBOUND",
              senderName: channel === "INSTAGRAM" ? "Instagram (Teléfono)" : "Messenger (Teléfono)",
              senderRole: "AGENT",
              body: echoText,
              externalMessageId: externalMid,
              status: "SENT",
            },
          });
          continue;
        }

        const senderId = String(ev.sender?.id || "").trim();
        if (!senderId) continue;

        let bodyText = String(ev.message?.text || ev.postback?.title || "").trim();
        if (!bodyText && Array.isArray(ev.message?.attachments) && ev.message.attachments.length > 0) {
          const attType = String(ev.message.attachments[0]?.type || "archivo");
          const mapType: Record<string, string> = {
            image: "📷 Imagen recibida",
            audio: "🎤 Audio recibido",
            video: "🎥 Video recibido",
            file: "📄 Archivo recibido",
            ig_reel: "🎬 Reel compartido",
            share: "🔗 Publicación compartida",
            story_mention: "📲 Te mencionó en una historia",
          };
          bodyText = mapType[attType] || `[Archivo ${attType}]`;
        }
        if (!bodyText) continue;

        let client = await prisma.client.findFirst({
          where: { workspaceId: msgWsId, code: senderId },
        });

        const needsName =
          !client ||
          /^(usuario|facebook|messenger|instagram)\s/i.test(client.company || "") ||
          /^(usuario|facebook|messenger|instagram)\s/i.test(client.contactName || "");

        const profile = needsName
          ? await fetchMetaSocialProfile(
              senderId,
              channel,
              socialToken,
              socialCfg?.metaPageId || undefined
            )
          : null;

        const displayName =
          profile?.name ||
          (channel === "INSTAGRAM" ? `Instagram ${senderId.slice(-4)}` : `Messenger ${senderId.slice(-4)}`);

        if (!client) {
          client = await prisma.client.create({
            data: {
              workspaceId: msgWsId,
              code: senderId,
              company: displayName,
              contactName: profile?.username ? `${displayName} (@${profile.username})` : displayName,
              stage: "NUEVO",
              source: channel,
            },
          });
        } else if (profile?.name) {
          client = await prisma.client.update({
            where: { id: client.id },
            data: {
              company: profile.name,
              contactName: profile.username ? `${profile.name} (@${profile.username})` : profile.name,
            },
          });
        }

        let conv = await prisma.conversation.findFirst({
          where: { workspaceId: msgWsId, channel, externalId: senderId },
          orderBy: { createdAt: "asc" },
        });
        if (!conv) {
          conv = await prisma.conversation.create({
            data: {
              workspaceId: msgWsId,
              channel,
              externalId: senderId,
              subject: client.company,
              clientId: client.id,
              unreadCount: 1,
              lastMessageAt: new Date(),
              lastMessagePreview: bodyText.slice(0, 140),
            },
          });
        } else {
          conv = await prisma.conversation.update({
            where: { id: conv.id },
            data: {
              subject: client.company,
              unreadCount: { increment: 1 },
              lastMessageAt: new Date(),
              lastMessagePreview: bodyText.slice(0, 140),
            },
          });
        }

        await prisma.message.create({
          data: {
            conversationId: conv.id,
            direction: "INBOUND",
            senderName: client.contactName || client.company,
            senderRole: "CLIENT",
            body: bodyText,
            externalMessageId: externalMid,
            status: "DELIVERED",
          },
        });

        // Auto-stop any active 1-7-90 follow-up sequence on inbound reply
        await prisma.sequenceEnrollment
          .updateMany({
            where: { workspaceId: msgWsId, clientId: client.id, status: "ACTIVA" },
            data: { status: "DETENIDA_RESPUESTA" },
          })
          .catch(() => {});

        // 1. Exclude coworkers / suppliers (Sin IA)
        if (client.contactType !== "CLIENTE") {
          if (conv.aiEnabled) {
            await prisma.conversation.update({
              where: { id: conv.id },
              data: { aiEnabled: false },
            });
          }
          continue;
        }

        // 2. Qualify purchase intent vs general inquiry & alert seller if ready to buy
        await qualifyLeadAndNotifySeller({
          clientId: client.id,
          conversationId: conv.id,
          messageBody: bodyText,
          isAudio: false,
        });

        // Reload conv in case qualifyLeadAndNotifySeller paused AI for hot lead
        const latestConv =
          (await prisma.conversation.findUnique({
            where: { id: conv.id },
            include: { messages: { orderBy: { createdAt: "desc" }, take: 12 } },
          })) || null;

        const skipAiForExisting =
          Boolean(socialCfg?.aiOnlyNewClients) && client.stage !== "NUEVO";

        if (
          latestConv &&
          latestConv.aiEnabled &&
          !socialCfg?.aiGlobalPaused &&
          !skipAiForExisting
        ) {
          const ai = await generateAiReply({
            workspaceId: msgWsId,
            userMessage: bodyText,
            channel,
            clientId: client.id,
            clientName: client.contactName || client.company,
            clientPhone: client.whatsapp || client.phone || "",
            clientCompany: client.company,
            conversationId: conv.id,
            conversationHistory: buildRecentConversationHistory(latestConv.messages, bodyText),
          });
          const sendRes = await sendMetaSocialMessage({
            workspaceId: msgWsId,
            channel,
            recipientId: senderId,
            text: ai.reply,
          });
          await prisma.message.create({
            data: {
              conversationId: conv.id,
              direction: "OUTBOUND",
              senderName: "Agente IA",
              senderRole: "AI",
              body: ai.reply,
              externalMessageId: sendRes.externalMessageId || "",
              status: sendRes.simulated ? "SIMULATED" : sendRes.ok ? "SENT" : "FAILED",
            },
          });
          await prisma.conversation.update({
            where: { id: conv.id },
            data: {
              lastMessageAt: new Date(),
              lastMessagePreview: ai.reply.slice(0, 140),
            },
          });
        }

        // 3. Silent CRM Autopilot: organizes Kanban stage, tags, summary & Agenda tasks automatically!
        await syncCrmFromConversation(conv.id, msgWsId).catch((e) =>
          console.error("Silent CRM autopilot social error:", e)
        );
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Meta webhook error:", err);
    return NextResponse.json({ error: "Error procesando webhook Meta" }, { status: 500 });
  }
}
