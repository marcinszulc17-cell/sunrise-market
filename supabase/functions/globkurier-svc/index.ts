// globkurier-svc — bramka GlobKurier dla innych systemów Sunrise (MySunrise: sklepy online i hurtownia).
// Logowanie do GK zostaje TU (sekrety GLOBKURIER_* tylko w Markecie); wywołujący podaje token serwisowy
// X-Sunrise-Service-Token (ten sam co Sunrise Pay / mkt-*). Rozliczenia i marże liczy wywołujący —
// bramka niczego nie obciąża i nie zapisuje.
// Dozwolone: GET /products, GET /payments, GET /order (number|hash), POST /order, pdf {url} (tylko domeny GK).
// verify_jwt = false — autoryzacja wyłącznie tokenem serwisowym (porównanie stałoczasowe).
const H = { "Content-Type": "application/json" };
const J = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: H });

const ENV = (Deno.env.get("GLOBKURIER_ENV") || "test").toLowerCase() === "prod" ? "prod" : "test";
const BASE = ENV === "prod" ? "https://api.globkurier.pl/v1" : "https://test.api.globkurier.pl/v1";
const GK_EMAIL = Deno.env.get("GLOBKURIER_EMAIL") || "";
const GK_PASSWORD = Deno.env.get("GLOBKURIER_PASSWORD") || "";
const LANG = { "Accept-Language": "pl" };

async function tokenSerwisowy(): Promise<string> {
  const z = Deno.env.get("SUNRISE_MARKET_SERVICE_TOKEN");
  if (z) return z;
  try {
    const url = Deno.env.get("SUPABASE_URL") ?? "", key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const r = await fetch(`${url}/rest/v1/internal_secrets?select=value&key=eq.sunrise_pay_service_token`, { headers: { apikey: key, Authorization: `Bearer ${key}`, "Accept-Profile": "market" } });
    const rows = await r.json().catch(() => []);
    return String(rows?.[0]?.value ?? "");
  } catch { return ""; }
}
const TOKEN = await tokenSerwisowy();
function rowne(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

let cached: { t: string; at: number } | null = null;
async function gkToken() {
  if (cached && Date.now() - cached.at < 20 * 60_000) return cached.t;
  const r = await fetch(`${BASE}/auth/login`, { method: "POST", headers: { ...H, ...LANG }, body: JSON.stringify({ email: GK_EMAIL, password: GK_PASSWORD }) });
  if (!r.ok) throw new Error(`GlobKurier auth ${r.status}`);
  const j = await r.json(); const t = j?.token || j?.data?.token;
  if (!t) throw new Error("GlobKurier: brak tokenu");
  cached = { t, at: Date.now() }; return t;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return J({ ok: false, error: "method" }, 405);
  if (!rowne(req.headers.get("x-sunrise-service-token") || "", TOKEN)) return J({ ok: false, error: "unauthorized" }, 401);
  try {
    const b = await req.json().catch(() => ({}));
    const akcja = String(b.akcja || (b.sciezka ? "gk" : "status"));
    if (akcja === "status") return J({ ok: true, configured: !!(GK_EMAIL && GK_PASSWORD), env: ENV });
    if (!GK_EMAIL || !GK_PASSWORD) return J({ ok: false, error: "not_configured" }, 503);
    const t = await gkToken();
    const naglowki = { ...H, ...LANG, "x-auth-token": t, Authorization: `Bearer ${t}` };

    if (akcja === "pdf") {
      const u = new URL(String(b.url || ""));
      if (u.protocol !== "https:" || !/(^|\.)globkurier\.pl$/i.test(u.hostname)) return J({ ok: false, error: "url_niedozwolony" }, 400);
      const r = await fetch(u, { headers: naglowki });
      if (!r.ok || !(r.headers.get("content-type") || "").includes("pdf")) return J({ ok: true, pdf_base64: null, status: r.status });
      const buf = new Uint8Array(await r.arrayBuffer());
      let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return J({ ok: true, pdf_base64: btoa(bin) });
    }

    const metoda = String(b.metoda || "GET").toUpperCase();
    const sciezka = String(b.sciezka || "");
    const dozwolone = (metoda === "GET" && /^\/(products|payments|order)(\?[^#]*)?$/.test(sciezka)) || (metoda === "POST" && sciezka === "/order");
    if (!dozwolone) return J({ ok: false, error: "sciezka_niedozwolona" }, 400);
    const r = await fetch(`${BASE}${sciezka}`, { method: metoda, headers: naglowki, ...(metoda === "POST" ? { body: JSON.stringify(b.body ?? {}) } : {}) });
    const txt = await r.text();
    let body: unknown; try { body = JSON.parse(txt); } catch { body = txt; }
    return J({ ok: r.ok, status: r.status, body }, 200);
  } catch (e) {
    return J({ ok: false, error: String((e as Error)?.message || e).slice(0, 300) }, 500);
  }
});
