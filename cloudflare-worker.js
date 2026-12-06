/**
 * Cloudflare Worker proxy for ODsay API.
 *
 * Configure a Worker secret named ODSAY_API_KEY in Cloudflare.
 * Deploy this file as the Worker entry point.
 * The GitHub Pages frontend should call this Worker with ?endpoint=<ODsay endpoint>.
 */
const ALLOWED_ORIGIN = "https://yangjunmo67.github.io";
const ALLOWED_ENDPOINTS = new Set([
  "searchStation",
  "searchSubwaySchedule",
  "subwayPath",
  "subwayPathSchedule",
  "subwayStationInfo"
]);

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin === ALLOWED_ORIGIN ? ALLOWED_ORIGIN : ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const headers = corsHeaders(origin);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== "GET") {
      return Response.json({ error: { message: "GET 요청만 허용됩니다." } }, { status: 405, headers });
    }
    if (!env.ODSAY_API_KEY) {
      return Response.json({ error: { message: "서버에 ODsay API 키가 설정되지 않았습니다." } }, { status: 500, headers });
    }

    const incoming = new URL(request.url);
    const endpoint = incoming.searchParams.get("endpoint");
    if (!ALLOWED_ENDPOINTS.has(endpoint)) {
      return Response.json({ error: { message: "허용되지 않은 API입니다." } }, { status: 400, headers });
    }

    const upstream = new URL("https://api.odsay.com/v1/api/" + endpoint);
    for (const [key, value] of incoming.searchParams.entries()) {
      if (key !== "endpoint") upstream.searchParams.set(key, value);
    }
    upstream.searchParams.set("apiKey", env.ODSAY_API_KEY);
    upstream.searchParams.set("output", "json");
    upstream.searchParams.set("lang", "0");

    try {
      const response = await fetch(upstream.toString(), {
        headers: { "Accept": "application/json" }
      });
      const body = await response.text();
      return new Response(body, {
        status: response.status,
        headers: {
          ...headers,
          "Content-Type": response.headers.get("Content-Type") || "application/json; charset=utf-8",
          "Cache-Control": "no-store"
        }
      });
    } catch {
      return Response.json({ error: { message: "ODsay 서버에 연결하지 못했습니다." } }, { status: 502, headers });
    }
  }
};
