// Centrum sprzedaży → Mój sklep (/sprzedawca/sklep, 2026-12-15): ustawienia osobistego sklepu /s/:slug.
// Produkty, zamówienia i płatności zostają w Markecie — tu tylko adres, nazwa, logo, baner i kolory.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { uploadProductImage } from "../lib/api";

type Sklep = { slug: string; nazwa: string; opis: string | null; logo_url: string | null; baner_url: string | null; kolor_glowny: string; kolor_tla: string; opublikowany: boolean };
const PUSTY: Sklep = { slug: "", nazwa: "", opis: "", logo_url: "", baner_url: "", kolor_glowny: "#E8891A", kolor_tla: "#101012", opublikowany: false };

const pole = { background: "var(--header)", border: "1px solid var(--line)", color: "var(--ink)" } as const;
const slugify = (s: string) => s.toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

export default function SellerSklep() {
  const [f, setF] = useState<Sklep | null>(null);
  const [brakSprzedawcy, setBrakSprzedawcy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wgrywam, setWgrywam] = useState<"" | "logo_url" | "baner_url">("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    supabase.schema("market").rpc("my_storefront").then(({ data }) => {
      const d = data as { ok: boolean; istnieje?: boolean; sklep?: Sklep; propozycja?: { nazwa: string; slug: string } } | null;
      if (!d?.ok) { setBrakSprzedawcy(true); return; }
      setF(d.istnieje && d.sklep ? { ...PUSTY, ...d.sklep } : { ...PUSTY, nazwa: d.propozycja?.nazwa ?? "", slug: d.propozycja?.slug ?? "" });
    });
  }, []);

  const set = <K extends keyof Sklep>(k: K, v: Sklep[K]) => setF((s) => (s ? { ...s, [k]: v } : s));

  async function wgraj(k: "logo_url" | "baner_url", plik?: File) {
    if (!plik) return;
    setWgrywam(k); setMsg(null);
    try { set(k, await uploadProductImage(plik)); } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : "Nie udało się wgrać zdjęcia" }); }
    setWgrywam("");
  }

  async function zapisz(opublikuj?: boolean) {
    if (!f) return;
    const dane = { ...f, opublikowany: opublikuj ?? f.opublikowany };
    setBusy(true); setMsg(null);
    const { data, error } = await supabase.schema("market").rpc("save_my_storefront", { p: dane });
    setBusy(false);
    const r = data as { ok: boolean; error?: string } | null;
    if (error || !r?.ok) { setMsg({ ok: false, text: r?.error || error?.message || "Nie udało się zapisać" }); return; }
    setF(dane);
    setMsg({ ok: true, text: dane.opublikowany ? "Sklep jest otwarty." : "Zapisano. Sklep jest zamknięty — otwórz go, gdy będzie gotowy." });
  }

  if (brakSprzedawcy) return <main className="min-h-screen px-4 py-10" style={{ background: "var(--bg)", color: "var(--ink)" }}><div className="mx-auto max-w-2xl rounded-2xl p-6" style={{ background: "var(--glass)", border: "1px solid var(--line)" }}>
    <div className="text-lg font-semibold">Najpierw aktywuj konto sprzedawcy</div>
    <Link to="/sprzedawca/dolacz" className="mt-3 inline-block font-semibold" style={{ color: "var(--gold)" }}>Dołącz jako sprzedawca →</Link></div></main>;
  if (!f) return <main className="min-h-screen px-4 py-10" style={{ background: "var(--bg)", color: "var(--mut)" }}>Wczytuję…</main>;

  const adres = `${window.location.origin}/s/${f.slug}`;
  return <main className="min-h-screen px-4 py-8 sm:px-6" style={{ background: "var(--bg)", color: "var(--ink)" }}><div className="mx-auto max-w-3xl space-y-5">
    <div>
      <h1 className="text-2xl font-semibold">Mój sklep</h1>
      <p className="mt-1 text-sm" style={{ color: "var(--mut)" }}>Twój własny sklep pod osobnym adresem: Twoje logo, kolory i tylko Twoje oferty. Produkty dodajesz jak zwykle w <Link to="/sprzedawca/oferty" style={{ color: "var(--gold)" }}>Moich ofertach</Link> — pokazują się i w sklepie, i w całym Markecie. Klient płaci portfelem Sunrise Pay albo kartą, dostaje 3% cashbacku i Ochronę Kupujących.</p>
    </div>

    <section className="flex flex-wrap items-center gap-3 rounded-2xl p-4" style={{ background: "var(--glass)", border: "1px solid var(--line)" }}>
      <span className="rounded-full px-3 py-1 text-xs font-semibold" style={f.opublikowany ? { background: "rgba(122,184,154,.15)", color: "var(--green)" } : { background: "rgba(255,255,255,.06)", color: "var(--mut)" }}>{f.opublikowany ? "Otwarty" : "Zamknięty"}</span>
      <code className="min-w-0 flex-1 truncate text-sm">{adres}</code>
      {f.opublikowany && <a href={adres} target="_blank" rel="noreferrer" className="text-sm font-semibold" style={{ color: "var(--gold)" }}>Zobacz →</a>}
      <button onClick={() => zapisz(!f.opublikowany)} disabled={busy || !f.slug || !f.nazwa} className="rounded-xl px-4 py-2 text-sm font-semibold" style={{ background: "linear-gradient(135deg,#E8891A,#F5A623)", color: "#000" }}>{f.opublikowany ? "Zamknij sklep" : "Otwórz sklep"}</button>
    </section>

    <section className="grid gap-4 rounded-2xl p-5" style={{ background: "var(--glass)", border: "1px solid var(--line)" }}>
      <label className="grid gap-1 text-sm">Nazwa sklepu<input value={f.nazwa} onChange={(e) => set("nazwa", e.target.value)} className="rounded-xl px-3 py-2" style={pole} /></label>
      <label className="grid gap-1 text-sm">Adres
        <div className="flex items-center gap-1"><span style={{ color: "var(--mut)" }}>{window.location.host}/s/</span><input value={f.slug} onChange={(e) => set("slug", slugify(e.target.value))} className="min-w-0 flex-1 rounded-xl px-3 py-2" style={pole} /></div>
      </label>
      <label className="grid gap-1 text-sm">Opis na stronie sklepu<textarea rows={3} value={f.opis ?? ""} onChange={(e) => set("opis", e.target.value)} className="rounded-xl px-3 py-2" style={pole} /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        {(["logo_url", "baner_url"] as const).map((k) => (
          <div key={k} className="grid gap-2 text-sm">{k === "logo_url" ? "Logo" : "Baner (szeroki obrazek u góry)"}
            {f[k] ? <img src={f[k] as string} alt="" className={`${k === "logo_url" ? "h-20 w-20 object-contain" : "h-20 w-full object-cover"} rounded-xl`} style={{ border: "1px solid var(--line)" }} /> : null}
            <div className="flex gap-2">
              <label className="cursor-pointer rounded-xl px-3 py-2 text-sm" style={pole}>{wgrywam === k ? "Wgrywam…" : "Wgraj zdjęcie"}<input type="file" accept="image/*,.heic,.heif" className="hidden" onChange={(e) => void wgraj(k, e.target.files?.[0])} /></label>
              {f[k] ? <button type="button" onClick={() => set(k, "")} className="text-sm" style={{ color: "var(--mut)" }}>Usuń</button> : null}
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex items-center gap-3 text-sm"><input type="color" value={f.kolor_glowny} onChange={(e) => set("kolor_glowny", e.target.value)} className="h-10 w-14 rounded" />Kolor przycisków i cen</label>
        <label className="flex items-center gap-3 text-sm"><input type="color" value={f.kolor_tla} onChange={(e) => set("kolor_tla", e.target.value)} className="h-10 w-14 rounded" />Kolor tła sklepu</label>
      </div>
      <div className="flex items-center gap-3">
        <button onClick={() => zapisz()} disabled={busy} className="rounded-xl px-5 py-2.5 text-sm font-semibold" style={{ background: "linear-gradient(135deg,#E8891A,#F5A623)", color: "#000" }}>{busy ? "Zapisuję…" : "Zapisz"}</button>
        {msg && <span className="text-sm" style={{ color: msg.ok ? "var(--green)" : "#F87171" }}>{msg.text}</span>}
      </div>
    </section>
  </div></main>;
}
