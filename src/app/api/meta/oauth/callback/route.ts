import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getIntegrationSettings, prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const origin = (process.env.NEXT_PUBLIC_APP_URL || url.origin).replace(/\/+$/, "");
  const fail = (msg: string) =>
    NextResponse.redirect(
      `${origin}/configuracion?tab=meta&meta_error=${encodeURIComponent(msg)}`
    );

  const errorMsg =
    url.searchParams.get("error_message") ||
    url.searchParams.get("error_description") ||
    url.searchParams.get("error");
  if (errorMsg) return fail(errorMsg);

  const code = (url.searchParams.get("code") || "").trim();
  const state = (url.searchParams.get("state") || "").trim();
  const appId = (process.env.META_MASTER_APP_ID || "").trim();
  const appSecret = (process.env.META_MASTER_APP_SECRET || "").trim();

  if (!appId || !appSecret) {
    return fail("Falta configurar META_MASTER_APP_ID y META_MASTER_APP_SECRET en Vercel.");
  }
  if (!code || !state || !state.includes(".")) {
    return fail("Respuesta OAuth de Meta incompleta o inválida.");
  }

  // Verify signed state (CSRF + tenant isolation)
  const [payloadB64, sigProvided] = state.split(".");
  const expectedSig = crypto
    .createHmac("sha256", appSecret)
    .update(payloadB64)
    .digest("base64url");
  const sigBufA = Buffer.from(sigProvided || "");
  const sigBufB = Buffer.from(expectedSig);
  if (sigBufA.length !== sigBufB.length || !crypto.timingSafeEqual(sigBufA, sigBufB)) {
    return fail("Estado OAuth inválido (firma incorrecta).");
  }

  let workspaceId = "";
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
    if (!parsed?.workspaceId || Date.now() - Number(parsed.ts || 0) > 15 * 60 * 1000) {
      return fail("La sesión de conexión con Meta expiró. Intenta de nuevo.");
    }
    workspaceId = String(parsed.workspaceId);
  } catch {
    return fail("No se pudo leer el estado OAuth.");
  }

  try {
    const redirectUri = `${origin}/api/meta/oauth/callback`;

    // 1. Exchange code -> short-lived user access token
    const tokenUrl = new URL("https://graph.facebook.com/v21.0/oauth/access_token");
    tokenUrl.searchParams.set("client_id", appId);
    tokenUrl.searchParams.set("client_secret", appSecret);
    tokenUrl.searchParams.set("redirect_uri", redirectUri);
    tokenUrl.searchParams.set("code", code);

    const tokenRes = await fetch(tokenUrl.toString(), { cache: "no-store" });
    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData?.access_token) {
      return fail(tokenData?.error?.message || "No se pudo intercambiar el código OAuth de Meta.");
    }

    let userToken = String(tokenData.access_token);

    // 2. Exchange short-lived -> 60-day long-lived user token (also makes Page tokens permanent)
    const longUrl = new URL("https://graph.facebook.com/v21.0/oauth/access_token");
    longUrl.searchParams.set("grant_type", "fb_exchange_token");
    longUrl.searchParams.set("client_id", appId);
    longUrl.searchParams.set("client_secret", appSecret);
    longUrl.searchParams.set("fb_exchange_token", userToken);
    const longRes = await fetch(longUrl.toString(), { cache: "no-store" }).catch(() => null);
    if (longRes?.ok) {
      const longData = await longRes.json().catch(() => ({}));
      if (longData?.access_token) userToken = String(longData.access_token);
    }

    const summaryParts: string[] = [];
    let pageId = "";
    let pageToken = "";
    let igId = "";
    let wabaId = "";
    let phoneNumberId = "";

    // 3. Discover Facebook Page + linked Instagram Business/Creator Account (Page token never expires)
    const pagesRes = await fetch(
      "https://graph.facebook.com/v21.0/me/accounts?fields=id,name,access_token,instagram_business_account{id,username},connected_instagram_account{id,username}",
      { headers: { Authorization: `Bearer ${userToken}` }, cache: "no-store" }
    ).catch(() => null);
    if (pagesRes?.ok) {
      const pagesData = await pagesRes.json().catch(() => ({}));
      const pagesList: Array<{
        id?: string;
        name?: string;
        access_token?: string;
        instagram_business_account?: { id?: string; username?: string };
        connected_instagram_account?: { id?: string; username?: string };
      }> = Array.isArray(pagesData?.data) ? pagesData.data : [];
      const getPageIg = (p: (typeof pagesList)[number]) =>
        p.instagram_business_account?.id
          ? p.instagram_business_account
          : p.connected_instagram_account?.id
          ? p.connected_instagram_account
          : null;
      // Prefer a page that already has an Instagram Professional/Business Account linked
      const bestPage =
        pagesList.find((p) => p.id && p.access_token && getPageIg(p)?.id) ||
        pagesList.find((p) => p.id && p.access_token) ||
        null;

      if (bestPage?.id && bestPage?.access_token) {
        pageId = String(bestPage.id);
        pageToken = String(bestPage.access_token);
        summaryParts.push(`Facebook: ${bestPage.name || pageId}`);

        // Auto-subscribe Page to CRM webhooks (Messenger + IG)
        await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(
            pageId
          )}/subscribed_apps?subscribed_fields=messages,messaging_postbacks,feed`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${pageToken}` },
            cache: "no-store",
          }
        ).catch(() => {});

        const linkedIg = getPageIg(bestPage);
        if (linkedIg?.id) {
          igId = String(linkedIg.id);
          const igUser = linkedIg.username ? `@${linkedIg.username}` : igId;
          summaryParts.push(`Instagram: ${igUser}`);
        }
      }
    }

    // 4. Discover WhatsApp Business Account (WABA) + Phone Number via debug_token granular_scopes
    const candidateWabaIds: string[] = [];
    const debugRes = await fetch(
      `https://graph.facebook.com/v21.0/debug_token?input_token=${encodeURIComponent(
        userToken
      )}&access_token=${encodeURIComponent(`${appId}|${appSecret}`)}`,
      { cache: "no-store" }
    ).catch(() => null);
    if (debugRes?.ok) {
      const debugData = await debugRes.json().catch(() => ({}));
      const scopes: Array<{ scope?: string; target_ids?: string[] }> =
        debugData?.data?.granular_scopes || [];
      for (const s of scopes) {
        if (
          (s.scope === "whatsapp_business_management" ||
            s.scope === "whatsapp_business_messaging") &&
          Array.isArray(s.target_ids)
        ) {
          for (const tid of s.target_ids) {
            const clean = String(tid || "").trim();
            if (clean && !candidateWabaIds.includes(clean)) candidateWabaIds.push(clean);
          }
        }
      }
    }

    if (candidateWabaIds.length === 0) {
      const bizRes = await fetch(
        "https://graph.facebook.com/v21.0/me/businesses?fields=owned_whatsapp_business_accounts{id,name}",
        { headers: { Authorization: `Bearer ${userToken}` }, cache: "no-store" }
      ).catch(() => null);
      if (bizRes?.ok) {
        const bizData = await bizRes.json().catch(() => ({}));
        const businesses: Array<{
          owned_whatsapp_business_accounts?: { data?: Array<{ id?: string }> };
        }> = bizData?.data || [];
        for (const b of businesses) {
          for (const w of b.owned_whatsapp_business_accounts?.data || []) {
            const clean = String(w?.id || "").trim();
            if (clean && !candidateWabaIds.includes(clean)) candidateWabaIds.push(clean);
          }
        }
      }
    }

    const isMetaTestNumber = (p: { display_phone_number?: string; verified_name?: string }) => {
      const digits = String(p.display_phone_number || "").replace(/\D/g, "");
      const name = String(p.verified_name || "").toLowerCase();
      return digits.startsWith("1555") || name.includes("test number");
    };

    let selectedPhoneDisplay = "";
    let fallbackWaba = "";
    let fallbackPhoneId = "";
    let fallbackPhoneDisplay = "";

    for (const candidateWaba of candidateWabaIds) {
      const phonesRes = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(
          candidateWaba
        )}/phone_numbers?fields=id,display_phone_number,verified_name`,
        { headers: { Authorization: `Bearer ${userToken}` }, cache: "no-store" }
      ).catch(() => null);
      const phonesData = phonesRes?.ok ? await phonesRes.json().catch(() => ({})) : {};
      const phones: Array<{ id?: string; display_phone_number?: string; verified_name?: string }> =
        Array.isArray(phonesData?.data) ? phonesData.data : [];

      const realPhone = phones.find((p) => p.id && !isMetaTestNumber(p));
      if (realPhone?.id) {
        wabaId = candidateWaba;
        phoneNumberId = String(realPhone.id);
        selectedPhoneDisplay = realPhone.display_phone_number || phoneNumberId;
        break;
      }
      if (!fallbackWaba) {
        fallbackWaba = candidateWaba;
        if (phones[0]?.id) {
          fallbackPhoneId = String(phones[0].id);
          fallbackPhoneDisplay = phones[0].display_phone_number || fallbackPhoneId;
        }
      }
    }

    if (!wabaId && fallbackWaba) {
      wabaId = fallbackWaba;
      phoneNumberId = fallbackPhoneId;
      selectedPhoneDisplay = fallbackPhoneDisplay;
    }

    if (wabaId) {
      // Auto-subscribe WABA to CRM webhook
      await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(wabaId)}/subscribed_apps`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${userToken}` },
          cache: "no-store",
        }
      ).catch(() => {});

      if (phoneNumberId) {
        summaryParts.push(`WhatsApp: ${selectedPhoneDisplay || phoneNumberId}`);
      }
    }

    // 5. Persist into tenant IntegrationSettings (preserving existing channels if not selected)
    const existing = await getIntegrationSettings(workspaceId);
    await prisma.integrationSettings.update({
      where: { id: workspaceId },
      data: {
        metaAccessToken: wabaId ? userToken : existing.metaAccessToken,
        metaWabaId: wabaId || existing.metaWabaId,
        metaPhoneNumberId: phoneNumberId || existing.metaPhoneNumberId,
        metaPageId: pageId || existing.metaPageId,
        metaPageAccessToken: pageToken || existing.metaPageAccessToken,
        metaIgAccountId: igId || existing.metaIgAccountId,
        metaAppSecret: appSecret,
        metaPublicWebhookUrl: existing.metaPublicWebhookUrl || origin,
        metaAutoReply: Boolean(wabaId || pageId || igId) ? true : existing.metaAutoReply,
      },
    });

    const summary =
      summaryParts.length > 0
        ? summaryParts.join(" · ")
        : "Cuenta conectada (no se detectaron Páginas o WABA con permisos).";

    await prisma.auditLog.create({
      data: {
        workspaceId,
        actorEmail: "meta-oauth",
        actorRole: "SYSTEM",
        action: "META_OAUTH_CONNECTED",
        entityType: "IntegrationSettings",
        entityId: workspaceId,
        summary: `Meta OAuth 1 clic completado: ${summary}`,
      },
    }).catch(() => {});

    return NextResponse.redirect(
      `${origin}/configuracion?tab=meta&meta_connected=${encodeURIComponent(summary)}`
    );
  } catch (err) {
    console.error("Meta OAuth callback error:", err);
    return fail("Error interno procesando la conexión con Meta.");
  }
}
