// Osobisty sklep sprzedawcy: /s/:slug (2026-12-15). Wizytówka firmy z jej logo i kolorami oraz tylko jej
// ofertami. Zakup zawsze przez Market: karta oferty → koszyk → portfel Sunrise Pay albo Karta (Stripe),
// cashback 3%, Ochrona Kupujących. Dane: market.storefront_public.
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { offerPath } from "../lib/offerId";
import { zl } from "../lib/money";
import { displayImageUrl } from "../lib/imageUrl";

type Oferta = { id: string; title: string; price_gross: number; image_url: string | null; category: string | null; subscription: boolean };
type Sklep = {
  slug: string; nazwa: string; opis: string | null; logo_url: string | null; baner_url: string | null;
  kolor_glowny: string; kolor_tla: string; seller_id: string; seller_type: string;
  rating: number; reviews_count: number; pickup_enabled: boolean;
};
type Dane = { ok: boolean; sklep: Sklep; liczba: number; kategorie: string[]; oferty: Oferta[] };

const PORCJA = 120;

/** Czy tekst na tle ma być jasny — sprzedawca może wybrać jasne albo ciemne tło. */
function jasnyTekst(hex: string): boolean {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b < 150;
}

export default function SklepSprzedawcy() {
  const { slug = "" } = useParams();
  const [d, setD] = useState<Dane | null>(null);
  const [stan, setStan] = useState<"laduje" | "ok" | "brak">("laduje");
  const [q, setQ] = useState("");
  const [szukane, setSzukane] = useState("");
  const [kat, setKat] = useState<string | null>(null);
  const [wiecej, setWiecej] = useState(false);

  useEffect(() => {
    let zyje = true;
    supabase.schema("market").rpc("storefront_public", { p_slug: slug, p_query: szukane || null, p_limit: PORCJA, p_offset: 0 })
      .then(({ data, error }) => {
        if (!zyje) return;
        if (error || !data) { setStan("brak"); return; }
        setD(data as Dane); setStan("ok");
        document.title = `${(data as Dane).sklep.nazwa} — sklep na Sunrise Market`;
      });
    return () => { zyje = false; };
  }, [slug, szukane]);

  async function pokazWiecej() {
    if (!d) return;
    setWiecej(true);
    const { data } = await supabase.schema("market").rpc("storefront_public", { p_slug: slug, p_query: szukane || null, p_limit: PORCJA, p_offset: d.oferty.length });
    setWiecej(false);
    if (data) setD({ ...d, oferty: [...d.oferty, ...((data as Dane).oferty || [])] });
  }

  const widoczne = useMemo(() => (d?.oferty || []).filter((o) => !kat || o.category === kat), [d, kat]);

  if (stan === "laduje") return <main className="grid min-h-screen place-items-center" style={{ background: "var(--bg)", color: "var(--mut)" }}>Wczytuję sklep…</main>;
  if (stan === "brak" || !d) {
    return <main className="grid min-h-screen place-items-center px-4" style={{ background: "var(--bg)", color: "var(--ink)" }}>
      <div className="max-w-md text-center"><div className="text-4xl">🏪</div><h1 className="mt-2 text-xl font-semibold">Tego sklepu nie ma albo jest jeszcze zamknięty</h1>
        <Link to="/" className="mt-4 inline-block text-sm font-semibold" style={{ color: "var(--gold)" }}>Przejdź do Sunrise Market →</Link></div>
    </main>;
  }

  const s = d.sklep;
  const tlo = s.kolor_tla || "#101012";
  const jasny = jasnyTekst(tlo);
  const tekst = jasny ? "#F5F1E8" : "#16161A";
  const przygaszony = jasny ? "rgba(245,241,232,.65)" : "rgba(22,22,26,.6)";
  const karta = jasny ? "rgba(255,255,255,.06)" : "#FFFFFF";
  const ramka = jasny ? "rgba(255,255,255,.12)" : "rgba(0,0,0,.08)";
  const akcent = s.kolor_glowny || "#E8891A";

  return <main className="min-h-screen" style={{ background: tlo, color: tekst }}>
    <header className="sticky top-0 z-30 backdrop-blur" style={{ background: jasny ? "rgba(0,0,0,.35)" : "rgba(255,255,255,.85)", borderBottom: `1px solid ${ramka}` }}>
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
        {s.logo_url ? <img src={displayImageUrl(s.logo_url, 160, 160)} alt="" className="h-10 w-10 rounded-xl object-contain" />
          : <div className="grid h-10 w-10 place-items-center rounded-xl text-lg font-bold" style={{ background: akcent, color: "#101012" }}>{s.nazwa.slice(0, 1).toUpperCase()}</div>}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold">{s.nazwa}</h1>
          {s.reviews_count > 0 && <div className="text-xs" style={{ color: przygaszony }}>★ {Number(s.rating).toFixed(1)} · {s.reviews_count} opinii</div>}
        </div>
        <Link to="/koszyk" className="rounded-xl px-4 py-2 text-sm font-semibold" style={{ background: akcent, color: "#101012" }}>🛒 Koszyk</Link>
      </div>
    </header>

    {s.baner_url && <img src={displayImageUrl(s.baner_url, 1600, 480)} alt="" className="mx-auto max-h-80 w-full max-w-6xl object-cover" />}

    <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      {s.opis && <p className="max-w-3xl whitespace-pre-line" style={{ color: przygaszony }}>{s.opis}</p>}
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <span className="rounded-full px-3 py-1" style={{ background: karta, border: `1px solid ${ramka}` }}>🛡️ Ochrona Kupujących Sunrise</span>
        <span className="rounded-full px-3 py-1" style={{ background: karta, border: `1px solid ${ramka}` }}>💛 3% cashback na portfel</span>
        <span className="rounded-full px-3 py-1" style={{ background: karta, border: `1px solid ${ramka}` }}>Portfel Sunrise Pay lub karta</span>
        {s.pickup_enabled && <span className="rounded-full px-3 py-1" style={{ background: karta, border: `1px solid ${ramka}` }}>🏪 Odbiór osobisty</span>}
      </div>

      <form className="mt-5 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); setKat(null); setSzukane(q.trim()); }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Szukaj w sklepie ${s.nazwa}`} aria-label="Szukaj w sklepie"
          className="w-full rounded-xl px-4 py-2.5 text-sm outline-none sm:w-80" style={{ background: karta, border: `1px solid ${ramka}`, color: tekst }} />
        <button className="rounded-xl px-4 py-2.5 text-sm font-semibold" style={{ background: akcent, color: "#101012" }}>Szukaj</button>
        {d.kategorie.length > 1 && <div className="flex w-full flex-wrap gap-2 pt-1">
          <button type="button" onClick={() => setKat(null)} className="rounded-full px-3 py-1.5 text-sm" style={kat === null ? { background: akcent, color: "#101012" } : { border: `1px solid ${ramka}` }}>Wszystko</button>
          {d.kategorie.map((k) => <button type="button" key={k} onClick={() => setKat(k)} className="rounded-full px-3 py-1.5 text-sm" style={kat === k ? { background: akcent, color: "#101012" } : { border: `1px solid ${ramka}` }}>{k}</button>)}
        </div>}
      </form>

      {widoczne.length === 0 ? <p className="py-16 text-center" style={{ color: przygaszony }}>Brak ofert{szukane ? ` dla „${szukane}”` : ""}.</p> : (
        <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {widoczne.map((o) => (
            <Link key={o.id} to={offerPath(o.id, o.title)} className="group overflow-hidden rounded-2xl transition hover:-translate-y-0.5" style={{ background: karta, border: `1px solid ${ramka}` }}>
              <div className="aspect-square overflow-hidden" style={{ background: jasny ? "rgba(255,255,255,.04)" : "#F4F4F5" }}>
                {o.image_url ? <img src={displayImageUrl(o.image_url, 600, 600)} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
                  : <div className="grid h-full place-items-center text-3xl">🛍️</div>}
              </div>
              <div className="p-3">
                <div className="line-clamp-2 text-sm font-semibold leading-5">{o.title}</div>
                <div className="mt-1 font-bold" style={{ color: akcent }}>{zl(o.price_gross)}{o.subscription ? " / mies." : ""}</div>
              </div>
            </Link>
          ))}
        </div>
      )}
      {!kat && d.oferty.length < d.liczba && (
        <div className="mt-6 text-center"><button onClick={pokazWiecej} disabled={wiecej} className="rounded-xl px-5 py-2.5 text-sm font-semibold" style={{ border: `1px solid ${ramka}` }}>{wiecej ? "Wczytuję…" : "Pokaż więcej ofert"}</button></div>
      )}
    </section>

    <footer style={{ borderTop: `1px solid ${ramka}` }}>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-5 text-sm sm:px-6" style={{ color: przygaszony }}>
        <span>{s.nazwa}</span>
        <Link to={`/sprzedawcy/${s.seller_id}`}>Opinie i dane sprzedawcy</Link>
        <a href="/legal/regulamin.html">Regulamin</a>
        <Link to="/" className="ml-auto">Sklep działa na <b>Sunrise Market</b></Link>
      </div>
    </footer>
  </main>;
}
