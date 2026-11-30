import { NextRequest, NextResponse } from "next/server";

// 1-line embeddable floating StaySuite Webchat launcher for any hotel's website
export async function GET(req: NextRequest) {
  const workspace = (req.nextUrl.searchParams.get("workspace") || "default").replace(/[^a-zA-Z0-9_-]/g, "");
  const origin = req.nextUrl.origin;

  const js = `(function(){
  if(window.__STAYSUITE_WIDGET_LOADED) return;
  window.__STAYSUITE_WIDGET_LOADED = true;
  var open = false;
  var wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;bottom:20px;right:20px;z-index:2147483000;font-family:system-ui,-apple-system,sans-serif;';
  var frame = document.createElement('iframe');
  frame.src = '${origin}/hotel-widget/${workspace}';
  frame.style.cssText = 'display:none;width:390px;max-width:calc(100vw - 24px);height:620px;max-height:calc(100vh - 100px);border:0;border-radius:20px;box-shadow:0 24px 60px rgba(15,23,42,.35);margin-bottom:12px;background:#fff;';
  var btn = document.createElement('button');
  btn.innerHTML = '🏨 Cotizar Estadía · IA 24/7';
  btn.style.cssText = 'display:flex;align-items:center;gap:8px;margin-left:auto;background:linear-gradient(135deg,#4f46e5,#06b6d4);color:#fff;border:0;padding:13px 20px;border-radius:999px;font-weight:700;font-size:13px;cursor:pointer;box-shadow:0 12px 30px rgba(79,70,229,.4);';
  btn.onclick = function(){
    open = !open;
    frame.style.display = open ? 'block' : 'none';
    btn.innerHTML = open ? '✕ Cerrar Asistente' : '🏨 Cotizar Estadía · IA 24/7';
  };
  wrap.appendChild(frame);
  wrap.appendChild(btn);
  document.body.appendChild(wrap);
})();`;

  return new NextResponse(js, {
    status: 200,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
