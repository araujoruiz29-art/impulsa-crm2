import { NextRequest, NextResponse } from "next/server";
import { getIntegrationSettings, prisma } from "@/lib/prisma";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { fetchMetaSocialProfile } from "@/lib/meta";

const PLACEHOLDER_RE = /^(usuario|facebook|messenger|instagram)\s/i;

function isPlaceholderSocialName(value?: string | null): boolean {
  const s = (value || "").trim();
  return !s || PLACEHOLDER_RE.test(s);
}

async function fetchBulkParticipantsMap(
  pageId: string,
  channel: "FACEBOOK" | "INSTAGRAM",
  accessToken: string,
  igAccountId?: string
): Promise<Map<string, { name: string; username?: string }>> {
  const map = new Map<string, { name: string; username?: string }>();
  if (!pageId || !accessToken) return map;

  try {
    const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/conversations?${
      channel === "INSTAGRAM" ? "platform=instagram&" : ""
    }fields=participants&limit=50`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    if (!res.ok) return map;
    const data = await res.json();
    const convs: Array<{
      participants?: { data?: Array<{ id?: string; name?: string; username?: string }> };
    }> = Array.isArray(data?.data) ? data.data : [];

    for (const conv of convs) {
      const participants = conv?.participants?.data || [];
      for (const p of participants) {
        const pid = String(p?.id || "").trim();
        if (!pid || pid === pageId || (igAccountId && pid === igAccountId)) continue;
        const name = String(p?.name || "").trim() || (p?.username ? `@${p.username}` : "");
        if (name && !map.has(pid)) {
          map.set(pid, {
            name,
            username: p?.username ? String(p.username).trim() : undefined,
          });
        }
      }
    }
  } catch {
    // ignore fallback errors
  }

  return map;
}

export async function POST(req: NextRequest) {
  try {
    const workspaceId = await getActiveWorkspaceId();
    if (workspaceId.startsWith("__")) {
      return NextResponse.json({ ok: false, error: "Sin acceso activo a esta empresa." }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const requestedChannel = String(body.channel || "").toUpperCase();
    const conversationId = body.conversationId ? String(body.conversationId).trim() : "";
    const limit = Math.min(Math.max(Number(body.limit) || 50, 1), 100);

    const cfg = await getIntegrationSettings(workspaceId);
    const token = (cfg.metaPageAccessToken || cfg.metaAccessToken || "").trim();
    const pageId = (cfg.metaPageId || "").trim() || undefined;
    const igAccountId = (cfg.metaIgAccountId || "").trim() || undefined;

    if (!token) {
      return NextResponse.json(
        {
          ok: false,
          error: "Conecta Facebook/Instagram desde Conexiones y empresa → «Conectar con Meta (1 clic)».",
        },
        { status: 400 }
      );
    }

    const channels: Array<"FACEBOOK" | "INSTAGRAM"> =
      requestedChannel === "FACEBOOK" || requestedChannel === "INSTAGRAM"
        ? [requestedChannel]
        : ["FACEBOOK", "INSTAGRAM"];

    const conversations = await prisma.conversation.findMany({
      where: {
        workspaceId,
        channel: { in: channels },
        externalId: { not: "" },
        ...(conversationId ? { id: conversationId } : {}),
      },
      include: { client: true },
      orderBy: { lastMessageAt: "desc" },
    });

    const candidates = conversations
      .filter((c) => {
        const senderId = (c.externalId || "").trim();
        if (!/^\d+$/.test(senderId)) return false;
        return (
          isPlaceholderSocialName(c.subject) ||
          (c.client !== null &&
            (isPlaceholderSocialName(c.client.company) ||
              isPlaceholderSocialName(c.client.contactName)))
        );
      })
      .slice(0, limit);

    if (candidates.length === 0) {
      return NextResponse.json({
        ok: true,
        checked: 0,
        updated: 0,
        unresolved: 0,
        message: "Todos los contactos de Facebook e Instagram ya tienen nombre.",
      });
    }

    const profileCache = new Map<string, Promise<{ name: string; username?: string } | null>>();
    const bulkMaps = new Map<"FACEBOOK" | "INSTAGRAM", Promise<Map<string, { name: string; username?: string }>>>();

    const getBulkMap = (ch: "FACEBOOK" | "INSTAGRAM") => {
      let promise = bulkMaps.get(ch);
      if (!promise) {
        promise = pageId
          ? fetchBulkParticipantsMap(pageId, ch, token, igAccountId)
          : Promise.resolve(new Map());
        bulkMaps.set(ch, promise);
      }
      return promise;
    };

    const resolveProfile = (senderId: string, ch: "FACEBOOK" | "INSTAGRAM") => {
      const key = `${ch}:${senderId}`;
      let promise = profileCache.get(key);
      if (!promise) {
        promise = (async () => {
          const direct = await fetchMetaSocialProfile(senderId, ch, token, pageId);
          if (direct?.name) return direct;
          if (pageId) {
            const bulk = await getBulkMap(ch);
            return bulk.get(senderId) || null;
          }
          return null;
        })();
        profileCache.set(key, promise);
      }
      return promise;
    };

    let updated = 0;
    let unresolved = 0;
    const updatedNames: string[] = [];

    const BATCH_SIZE = 5;
    for (let i = 0; i < candidates.length; i += BATCH_SIZE) {
      const batch = candidates.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map(async (conv) => {
          const channel = conv.channel as "FACEBOOK" | "INSTAGRAM";
          const senderId = conv.externalId.trim();
          const profile = await resolveProfile(senderId, channel);

          if (!profile?.name || isPlaceholderSocialName(profile.name)) {
            unresolved += 1;
            return;
          }

          const cleanName = profile.name.trim();
          const cleanUsername = profile.username
            ? profile.username.replace(/^@+/, "").trim()
            : "";
          const fullContactName =
            cleanUsername && !cleanName.includes(`@${cleanUsername}`)
              ? `${cleanName} (@${cleanUsername})`
              : cleanName;

          let finalCompany = cleanName;
          if (conv.client) {
            const nextCompany = isPlaceholderSocialName(conv.client.company)
              ? cleanName
              : conv.client.company;
            const nextContactName = isPlaceholderSocialName(conv.client.contactName)
              ? fullContactName
              : conv.client.contactName;
            finalCompany = nextCompany;

            if (nextCompany !== conv.client.company || nextContactName !== conv.client.contactName) {
              await prisma.client.update({
                where: { id: conv.client.id },
                data: {
                  company: nextCompany,
                  contactName: nextContactName,
                },
              });
            }
          }

          if (isPlaceholderSocialName(conv.subject)) {
            await prisma.conversation.update({
              where: { id: conv.id },
              data: { subject: finalCompany },
            });
          }

          await prisma.message.updateMany({
            where: {
              conversationId: conv.id,
              direction: "INBOUND",
              senderRole: "CLIENT",
            },
            data: { senderName: fullContactName },
          });

          updated += 1;
          if (updatedNames.length < 20) updatedNames.push(fullContactName);
        })
      );
    }

    const message =
      updated > 0
        ? unresolved > 0
          ? `Nombres Meta actualizados: ${updated} de ${candidates.length} contactos resueltos (${unresolved} sin perfil público en Meta).`
          : `Nombres Meta actualizados: ${updated} ${updated === 1 ? "contacto resuelto" : "contactos resueltos"} correctamente.`
        : `Se revisaron ${candidates.length} contactos de FB/IG, pero Meta no devolvió nombre (privacidad del usuario o permisos del token).`;

    return NextResponse.json({
      ok: true,
      checked: candidates.length,
      updated,
      unresolved,
      updatedNames,
      message,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Error actualizando nombres desde Meta.",
      },
      { status: 500 }
    );
  }
}
