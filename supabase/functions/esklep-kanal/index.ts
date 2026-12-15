// esklep-kanal — kanał „Sunrise Market” dla sklepów online z MySunrise (wywołuje MySunrise, token serwisowy).
// Akcje:
//   sprzedawca {nip, nazwa, email, telefon, akceptacja_at} → konto Partnera Handlowego (business) firmy; zwraca seller_id
//   oferty {seller_id, sklep_id, produkty:[{produkt_id, nazwa, opis, cena, stan, zdjecia[], kategoria?, aktywny}]}
//          → tworzy/aktualizuje oferty (fulfillment_provider 'mysunrise_sklep', commission_model 'cashback_only')
//   status {zamowienie_id, sklep_id, stan: 'wyslane'|'dostarczone', nr_przesylki?} → 'wyslane' oznacza zadania realizacji;
//          'dostarczone' tylko dopisuje numer (dostarczenie potwierdza kupujący/kurier — Ochrona Kupujących)
// Zasady Marketu bez zmian (prowizja, cashback, Ochrona Kupujących). verify_jwt = false, autoryzacja tokenem.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const H = { "Content-Type": "application/json" };
const J = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: H });
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { db: { schema: "market" }, auth: { persistSession: false } });

async function tokenSerwisowy() {
  const z = Deno.env.get("SUNRISE_MARKET_SERVICE_TOKEN");
  if (z) return z;
  const { data } = await sb.from("internal_secrets").select("value").eq("key", "sunrise_pay_service_token").maybeSingle();
  return String(data?.value ?? "");
}
const TOKEN = await tokenSerwisowy();
const rowne = (a: string, b: string) => { if (!a || !b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const nipOk = (n: string) => { if (!/^\d{10}$/.test(n)) return false; const w = [6, 5, 7, 2, 3, 4, 5, 6, 7]; const s = w.reduce((a, x, i) => a + x * Number(n[i]), 0) % 11; return s !== 10 && s === Number(n[9]); };

Deno.serve(async (req) => {
  if (req.method !== "POST") return J({ ok: false, error: "method" }, 405);
  if (!rowne(req.headers.get("x-sunrise-service-token") || "", TOKEN)) return J({ ok: false, error: "unauthorized" }, 401);
  try {
    const b = await req.json().catch(() => ({}));
    const akcja = String(b.akcja || "");

    if (akcja === "sprzedawca") {
      const nip = String(b.nip || "").replace(/\D/g, "");
      const email = String(b.email || "").trim().toLowerCase();
      if (!nipOk(nip)) return J({ ok: false, error: "Nieprawidłowy NIP firmy" }, 400);
      if (!email.includes("@")) return J({ ok: false, error: "Brak e-maila konta Sunrise Pay" }, 400);
      if (!b.akceptacja_at) return J({ ok: false, error: "Firma nie zaakceptowała Regulaminu Sunrise Market" }, 400);
      const { data: istn } = await sb.from("sellers").select("id, status, seller_type").or(`nip.eq.${nip},email.eq.${email}`).order("created_at").limit(1).maybeSingle();
      if (istn) {
        if (istn.seller_type === "sunrise") return J({ ok: false, error: "To konto Sunrise — produkty Sunrise trafiają do Marketu automatycznie" }, 400);
        if (istn.status === "suspended" || istn.status === "closed") return J({ ok: false, error: "Konto sprzedawcy w Markecie jest zawieszone — skontaktuj się z obsługą" }, 409);
        await sb.from("sellers").update({ seller_type: "business", nip, legal_name: String(b.nazwa || "").slice(0, 200) || undefined, status: "active",
          terms_accepted_at: b.akceptacja_at, updated_at: new Date().toISOString() }).eq("id", istn.id);
        return J({ ok: true, seller_id: istn.id });
      }
      const { data: cfg } = await sb.from("partner_program_config").select("free_months").eq("id", 1).maybeSingle();
      const mies = Number(cfg?.free_months ?? 12);
      const dzis = new Date(); const wolne = new Date(dzis); wolne.setMonth(wolne.getMonth() + mies);
      const start = new Date(wolne); start.setDate(start.getDate() + 1);
      const d = (x: Date) => x.toISOString().slice(0, 10);
      const { data: s, error } = await sb.from("sellers").insert({
        legal_name: String(b.nazwa || nip).slice(0, 200), nip, email, phone: b.telefon || null, status: "active", kyc_status: "verified",
        seller_type: "business", terms_accepted_at: b.akceptacja_at, partner_since: d(dzis), subscription_free_until: d(wolne), subscription_billing_starts: d(start),
        nip_sprawdzony_at: new Date().toISOString(),
      }).select("id").single();
      if (error) throw error;
      await sb.from("seller_contexts").insert({ seller_id: s.id, context: "market", enabled: true }).then(() => null, () => null);
      return J({ ok: true, seller_id: s.id, nowe: true });
    }

    if (akcja === "oferty") {
      const sellerId = String(b.seller_id || ""), sklepId = String(b.sklep_id || "");
      const { data: s } = await sb.from("sellers").select("id, status, seller_type").eq("id", sellerId).maybeSingle();
      if (!s || s.seller_type !== "business") return J({ ok: false, error: "Nieznany sprzedawca" }, 404);
      const wyniki: unknown[] = [];
      for (const p of (Array.isArray(b.produkty) ? b.produkty : []).slice(0, 100)) {
        const pid = String(p.produkt_id || "");
        try {
          const { data: ist } = await sb.from("offers").select("id, category_id").eq("seller_id", sellerId).eq("fulfillment_provider", "mysunrise_sklep")
            .eq("attributes->>esklep_produkt_id", pid).maybeSingle();
          let slug = String(p.kategoria || "");
          let catId: string | null = null;
          if (slug) {
            const { data: c } = await sb.from("categories").select("id").eq("slug", slug).maybeSingle();
            const { count } = c ? await sb.from("categories").select("id", { count: "exact", head: true }).eq("parent_id", c.id) : { count: 1 };
            if (c && !count) catId = c.id; else slug = "";
          }
          if (!catId && ist?.category_id) catId = ist.category_id;
          if (!catId) {
            const { data: dob } = await sb.rpc("esklep_dobierz_kategorie", { p_nazwa: `${p.nazwa ?? ""} ${p.kategoria_sklepu ?? ""}` });
            if (dob) { slug = String(dob); const { data: c } = await sb.from("categories").select("id").eq("slug", slug).single(); catId = c.id; }
          }
          const zdjecia: string[] = (Array.isArray(p.zdjecia) ? p.zdjecia : []).filter((u: unknown) => typeof u === "string" && /^https:\/\//.test(u as string));
          const cena = Math.round(Number(p.cena) * 100) / 100;
          const stan = Math.max(0, Math.floor(Number(p.stan ?? 0)));
          const aktywna = !!p.aktywny && cena > 0 && zdjecia.length > 0 && !!catId && s.status === "active";
          const powod = !catId ? "Wybierz kategorię w Sunrise Market" : !zdjecia.length ? "Dodaj zdjęcie produktu" : !(cena > 0) ? "Cena musi być większa od zera" : null;
          if (!catId && !ist) { wyniki.push({ produkt_id: pid, ok: false, blad: powod }); continue; }
          const pola = {
            title: String(p.nazwa || "").slice(0, 200), description: p.opis || null, price_gross: cena, stock: stan,
            status: aktywna ? (stan > 0 ? "active" : "sold_out") : (p.aktywny ? "draft" : "paused"),
            image_url: zdjecia[0] || null, category_id: catId,
            attributes: { esklep_produkt_id: pid, esklep_sklep_id: sklepId, source: "mysunrise_sklep", ...(p.sku ? { sku: p.sku } : {}) },
            updated_at: new Date().toISOString(),
          };
          let offerId = ist?.id as string | undefined;
          if (offerId) await sb.from("offers").update(pola).eq("id", offerId);
          else {
            const { data: o, error } = await sb.from("offers").insert({ ...pola, seller_id: sellerId, currency: "PLN", fulfillment_provider: "mysunrise_sklep", commission_model: "cashback_only" }).select("id").single();
            if (error) throw error; offerId = o.id;
          }
          await sb.from("offer_images").delete().eq("offer_id", offerId);
          if (zdjecia.length > 1) await sb.from("offer_images").insert(zdjecia.slice(1, 12).map((url, i) => ({ offer_id: offerId, url, sort: i })));
          wyniki.push({ produkt_id: pid, ok: aktywna || !p.aktywny, offer_id: offerId, kategoria: slug || null, status: pola.status, blad: p.aktywny && !aktywna ? (powod ?? "Konto sprzedawcy nieaktywne") : null });
        } catch (e) {
          wyniki.push({ produkt_id: pid, ok: false, blad: String((e as Error)?.message || e).slice(0, 200) });
        }
      }
      return J({ ok: true, wyniki });
    }

    if (akcja === "status") {
      const orderId = String(b.zamowienie_id || ""), sklepId = String(b.sklep_id || "");
      const { data: zad } = await sb.from("fulfillment_tasks").select("id, offer_id, offers!inner(attributes)").eq("order_id", orderId).eq("offers.attributes->>esklep_sklep_id", sklepId);
      const ids = (zad ?? []).map((z: { id: string }) => z.id);
      if (!ids.length) return J({ ok: false, error: "Brak pozycji tego sklepu w zamówieniu" }, 404);
      const nr = b.nr_przesylki ? String(b.nr_przesylki).slice(0, 80) : null;
      if (b.stan === "wyslane") {
        await sb.from("fulfillment_tasks").update({ status: "shipped", ...(nr ? { tracking_no: nr } : {}), updated_at: new Date().toISOString() }).in("id", ids).or("status.is.null,status.not.in.(shipped,handed_over,delivered,cancelled)");
      } else if (b.stan === "dostarczone") {
        // Dostarczenie potwierdza kupujący, kurier albo upływ okna Ochrony Kupujących — nie sprzedawca
        // (inaczej wypłata zwalniałaby się na jego słowo). Zapisujemy tylko numer przesyłki.
        if (nr) await sb.from("fulfillment_tasks").update({ tracking_no: nr, updated_at: new Date().toISOString() }).in("id", ids);
        return J({ ok: true, uwaga: "Dostarczenie potwierdza kupujący lub kurier" });
      } else return J({ ok: false, error: "Nieznany stan" }, 400);
      if (nr) await sb.from("orders").update({ tracking_no: nr }).eq("id", orderId).is("tracking_no", null);
      await sb.rpc("sync_order_status_from_fulfillment", { p_order: orderId });
      return J({ ok: true });
    }
    return J({ ok: false, error: "Nieznana akcja" }, 400);
  } catch (e) {
    return J({ ok: false, error: String((e as Error)?.message || e).slice(0, 300) }, 500);
  }
});
