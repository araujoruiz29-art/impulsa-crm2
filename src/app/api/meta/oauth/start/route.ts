import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireOwnerOrAdmin } from "@/lib/workspace";

export async function GET(req: NextRequest) {
  const reqOrigin = new URL(req.url).origin;
  const origin = (process.env.NEXT_PUBLIC_APP_URL || reqOrigin).replace(/\/+$/, "");
  const auth = await requireOwnerOrAdmin();
  if (!auth.ok) {
    return NextResponse.redirect(
      `${origin}/configuracion?tab=meta&meta_error=${encodeURIComponent(auth.error)}`
    );
  }

  const appId = (process.env.META_MASTER_APP_ID || "").trim();
  const appSecret = (process.env.META_MASTER_APP_SECRET || "").trim();
  const configId = (process.env.META_OAUTH_CONFIG_ID || "").trim();

  if (!appId || !appSecret) {
    return NextResponse.redirect(
      `${origin}/configuracion?tab=meta&meta_error=${encodeURIComponent(
        "Falta configurar META_MASTER_APP_ID y META_MASTER_APP_SECRET en Vercel."
      )}`
    );
  }

  const payload = Buffer.from(
    JSON.stringify({ workspaceId: auth.workspaceId, ts: Date.now() })
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", appSecret).update(payload).digest("base64url");
  const state = `${payload}.${sig}`;

  const redirectUri = `${origin}/api/meta/oauth/callback`;
  const oauthUrl = new URL("https://www.facebook.com/v21.0/dialog/oauth");
  oauthUrl.searchParams.set("client_id", appId);
  oauthUrl.searchParams.set("redirect_uri", redirectUri);
  oauthUrl.searchParams.set("state", state);
  oauthUrl.searchParams.set("response_type", "code");

  if (configId) {
    oauthUrl.searchParams.set("config_id", configId);
    oauthUrl.searchParams.set("override_default_response_type", "true");
  } else {
    oauthUrl.searchParams.set(
      "scope",
      [
        "pages_show_list",
        "pages_messaging",
        "pages_manage_metadata",
        "pages_read_engagement",
        "instagram_basic",
        "instagram_manage_messages",
        "whatsapp_business_management",
        "whatsapp_business_messaging",
        "business_management",
      ].join(",")
    );
  }

  return NextResponse.redirect(oauthUrl.toString());
}
