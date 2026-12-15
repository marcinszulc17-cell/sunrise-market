import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import Sso from "./pages/Sso";
import MarketEnhanced from "./pages/MarketEnhanced";
import Obserwowane from "./pages/Obserwowane";
import Start from "./pages/Start";
import Home from "./pages/Home";
import Login from "./pages/Login";
import ProductRouter from "./pages/ProductRouter";
import AdvancedSearchUniversal from "./pages/AdvancedSearchUniversal";
import Koszyk from "./pages/Koszyk";
import Konto from "./pages/Konto";
import PwaInstallPrompt from "./components/PwaInstallPrompt";
import BlackWeekendPopup from "./components/BlackWeekendPopup";
import MobileAppNav from "./components/MobileAppNav";
import { PageSkeleton } from "./components/Skeleton";
import SuriChat from "./components/SuriChat";
import SellerTopBar from "./components/SellerTopBar";
import { supabase } from "./lib/supabase";
import { initTheme } from "./lib/theme";
import { startMarketBookingAvailability } from "./lib/marketBookingAvailability";
import { startMarketAvailabilityFilter } from "./lib/marketAvailabilityFilter";
import { startQuickBookingDeepLink } from "./lib/quickBookingDeepLink";
import { startSellerResourceOperationalStatus } from "./lib/sellerResourceOperationalStatus";
import { startSellerResourceOperationsNav } from "./lib/sellerResourceOperationsNav";
import "./index.css";
// Podział bundla (2026-09-06): rzadziej odwiedzane strony ładują się na żądanie; gorące ścieżki (Start, oferta, szukaj, login, konto, koszyk) w głównym pakiecie.
const CategoryPortal = React.lazy(() => import("./pages/CategoryPortal"));
const Portfel = React.lazy(() => import("./pages/Portfel"));
const Rozliczenia = React.lazy(() => import("./pages/Rozliczenia"));
const LegacySellerGate = React.lazy(() => import("./pages/LegacySellerGate"));
const SellerHome = React.lazy(() => import("./pages/SellerHome"));
const SellerJoin = React.lazy(() => import("./pages/SellerJoin"));
const SprzedawcaWystaw = React.lazy(() => import("./pages/SprzedawcaWystaw"));
const TradePartnerActivate = React.lazy(() => import("./pages/TradePartnerActivate"));
const PartnerDashboard = React.lazy(() => import("./pages/PartnerDashboard"));
const SellerOffersRouter = React.lazy(() => import("./pages/SellerOffersRouter"));
const SellerOfferEdit = React.lazy(() => import("./pages/SellerOfferEdit"));
const SellerOrdersRouter = React.lazy(() => import("./pages/SellerOrdersRouter"));
const SellerBookingsManage = React.lazy(() => import("./pages/SellerBookingsManage"));
const SellerBookingSetup = React.lazy(() => import("./pages/SellerBookingSetup"));
const SellerResourceSchedules = React.lazy(() => import("./pages/SellerResourceSchedules"));
const SellerResourceOperationsPage = React.lazy(() => import("./pages/SellerResourceOperationsPage"));
const SellerLeads = React.lazy(() => import("./pages/SellerLeads"));
const SellerReviews = React.lazy(() => import("./pages/SellerReviews"));
const SellerPickup = React.lazy(() => import("./pages/SellerPickup"));
const ONas = React.lazy(() => import("./pages/ONas"));
const Pomoc = React.lazy(() => import("./pages/Pomoc"));
const Wiadomosci = React.lazy(() => import("./pages/Wiadomosci"));
const CityLanding = React.lazy(() => import("./pages/CityLanding"));
const SellerProfile = React.lazy(() => import("./pages/SellerProfile"));
const SklepSprzedawcy = React.lazy(() => import("./pages/SklepSprzedawcy"));
const SellerSklep = React.lazy(() => import("./pages/SellerSklep"));
const SaleConfirmation = React.lazy(() => import("./pages/SaleConfirmation"));
const VerifyRequest = React.lazy(() => import("./pages/VerifyRequest"));
const Compare = React.lazy(() => import("./pages/Compare"));
const Noclegi = React.lazy(() => import("./pages/Noclegi"));
const Praca = React.lazy(() => import("./pages/Praca"));
const TematLokalny = React.lazy(() => import("./pages/TematLokalny"));
const SellerApi = React.lazy(() => import("./pages/SellerApi"));
const DlaPartnerow = React.lazy(() => import("./pages/DlaPartnerow"));
const DlaObiektow = React.lazy(() => import("./pages/DlaObiektow"));
const Materialy = React.lazy(() => import("./pages/Materialy"));
const Zamowienia = React.lazy(() => import("./pages/Zamowienia"));
const Cennik = React.lazy(() => import("./pages/Cennik"));
const Operator = React.lazy(() => import("./pages/Operator"));
const OperatorVerify = React.lazy(() => import("./pages/OperatorVerify"));
const OperatorBookingRefundExceptions = React.lazy(() => import("./pages/OperatorBookingRefundExceptions"));
const Rezerwacje = React.lazy(() => import("./pages/Rezerwacje"));
const Odbior = React.lazy(() => import("./pages/Odbior"));
const Powiadomienia = React.lazy(() => import("./pages/Powiadomienia"));
const SellerPulse = React.lazy(() => import("./pages/SellerPulse"));

import { startReferralAttribution, zapamietajKodZAdresu } from "./lib/referralAttribution";

initTheme();
startMarketBookingAvailability();
startMarketAvailabilityFilter();
startQuickBookingDeepLink();
startSellerResourceOperationalStatus();
startSellerResourceOperationsNav();
// Kod polecajacy: dluga postac ?ref=KOD (dziala dalej — sa juz wydrukowane kody QR)
// oraz krotka /r/KOD — decyzja wlasciciela 2026-09-19.
// Uwaga na oczekiwania: krotsza postac NIE zmniejsza gestosci kodu QR. Sprawdzone:
// 38 znakow i 35 znakow daja tak samo 37 modulow, bo obie mieszcza sie w tej samej
// wersji symbolu. Zysk jest wylacznie ludzki — link wyglada lepiej wklejony
// w wiadomosc, w opis profilu albo podyktowany przez telefon.
// Zapis kodu i JEGO UZYCIE to dwie rozne rzeczy. Do 2026-09-24 robilismy tylko
// pierwsza: kod ladowal w localStorage i tam zostawal na zawsze. Zadne polecenie
// z Marketu nie doszlo do ambasadora. Przypisanie robi teraz
// startReferralAttribution() — patrz src/lib/referralAttribution.ts.
try {
  const krotkiLink = zapamietajKodZAdresu();
  // /r/KOD to samo przekierowanie — po zapisaniu kodu odsylamy na strone glowna,
  // zeby adres w pasku nie zostal z technicznym kodem.
  if (krotkiLink) window.history.replaceState({}, "", "/");
} catch { /* ignore */ }
startReferralAttribution();

// Aplikacja dodana na ekran początkowy telefonu potrafi tygodniami chodzić na starym
// kodzie: przeglądarka trzyma poprzedniego service workera, dopóki wszystkie karty nie
// zostaną zamknięte — a ikony z ekranu początkowego nikt nie zamyka. Dlatego:
//  1) sprawdzamy aktualizację przy starcie i przy każdym powrocie do aplikacji,
//  2) nowy worker przejmuje stronę od razu (skip-waiting),
//  3) po przejęciu przeładowujemy widok jeden raz, żeby wejść na nową wersję.
if ("serviceWorker" in navigator) {
  let przeladowano = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (przeladowano) return;
    przeladowano = true;
    window.location.reload();
  });
  window.addEventListener("load", async () => {
    try {
      const reg = await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
      const przejmij = () => reg.waiting?.postMessage({ type: "skip-waiting" });
      reg.addEventListener("updatefound", () => {
        reg.installing?.addEventListener("statechange", function () {
          if (this.state === "installed" && navigator.serviceWorker.controller) przejmij();
        });
      });
      przejmij();
      await reg.update();
      document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update().catch(() => {}); });
    } catch { /* optional */ }
  });
}

const NOINDEX_PREFIXES = ["/sprzedawca", "/operator", "/konto", "/portfel", "/koszyk", "/zamowienia", "/rezerwacje", "/odbior", "/powiadomienia", "/login", "/sso", "/verify", "/potwierdz-zakup", "/szukaj", "/porownaj"];

function RouteMeta() {
  const { pathname } = useLocation();
  // Wejście widoku w SPA: krótka animacja pierwszego dziecka #root przy zmianie trasy (prefers-reduced-motion respektowane w CSS)
  React.useEffect(() => {
    const el = document.getElementById("root")?.firstElementChild as HTMLElement | null;
    if (!el) return; el.classList.remove("page-enter"); void el.offsetWidth; el.classList.add("page-enter");
    const t = setTimeout(() => el.classList.remove("page-enter"), 250); return () => clearTimeout(t);
  }, [pathname]);
  React.useEffect(() => {
    const noindex = NOINDEX_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
    const robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]') ?? document.head.appendChild(document.createElement("meta"));
    robots.setAttribute("name", "robots");
    robots.setAttribute("content", noindex ? "noindex, nofollow" : "index, follow");
    const cleanPath = pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
    const canonicalUrl = `https://sunrisemarket.pl${cleanPath}`;
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]') ?? document.head.appendChild(document.createElement("link"));
    canonical.setAttribute("rel", "canonical");
    canonical.setAttribute("href", canonicalUrl);
    const ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (ogUrl) ogUrl.setAttribute("content", canonicalUrl);
  }, [pathname]);
  return null;
}

function OzeRedirect() { const { slug } = useParams(); return <Navigate to={`/miasto/${slug}`} replace />; }

function RootEntry() {
  const isAppDomain = window.location.hostname.toLowerCase() === "app.sunrisemarket.pl";
  const [state, setState] = React.useState<"loading" | "authed" | "guest">(isAppDomain ? "loading" : "authed");
  React.useEffect(() => {
    if (!isAppDomain) return;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => { if (alive) setState(data.session ? "authed" : "guest"); }).catch(() => { if (alive) setState("guest"); });
    return () => { alive = false; };
  }, [isAppDomain]);
  // Ekran startowy „hub” na telefonie (≤ 640 px) i w aplikacji; duży ekran sunrisemarket.pl zostaje przy pełnej stronie głównej.
  const [narrow, setNarrow] = React.useState(() => window.matchMedia("(max-width: 640px)").matches);
  React.useEffect(() => { const mq = window.matchMedia("(max-width: 640px)"); const on = () => setNarrow(mq.matches); mq.addEventListener("change", on); return () => mq.removeEventListener("change", on); }, []);
  // Duży ekran sunrisemarket.pl: premium strona główna (Home); wyszukiwanie ?q= z zewnątrz trafia do pełnego katalogu.
  const sp = new URLSearchParams(window.location.search); const hasQuery = !!(sp.get("q") || sp.get("dzial"));
  if (!isAppDomain) return narrow ? <Start /> : hasQuery ? <MarketEnhanced /> : <Home />;
  if (state === "guest") return <Login />;
  if (state === "loading") return <main className="min-h-[100dvh] grid place-items-center" style={{ background: "#080c12", color: "#EDE7D6" }}><div className="text-center"><img src="/logo-sunrise-market-light.png" alt="Sunrise Market" className="mx-auto h-14 w-auto" /><div className="mt-4 text-sm" style={{ color: "var(--mut)" }}>Uruchamiam Sunrise Market…</div></div></main>;
  return narrow ? <Start /> : hasQuery ? <MarketEnhanced /> : <Home />;
}

function SellerChrome() {
  const { pathname } = useLocation();
  const sellerArea = pathname === "/sprzedawca" || pathname.startsWith("/sprzedawca/");
  if (!sellerArea) return null;
  return <SellerTopBar />;
}

function AppChrome() {
  const { pathname } = useLocation();
  const isAppDomain = window.location.hostname.toLowerCase() === "app.sunrisemarket.pl";
  // Na app.* korzeń pokazuje ekran logowania TYLKO gościowi. Zalogowany widzi tam sklep,
  // więc pasek menu musi być widoczny — wcześniej znikał dla wszystkich na "/".
  const [authed, setAuthed] = React.useState<boolean | null>(isAppDomain ? null : true);
  React.useEffect(() => {
    if (!isAppDomain) return;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => { if (alive) setAuthed(!!data.session); }).catch(() => { if (alive) setAuthed(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => { if (alive) setAuthed(!!session); });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [isAppDomain]);
  const authScreen = pathname === "/login" || pathname === "/sso" || (pathname === "/" && isAppDomain && authed !== true);
  if (authScreen) return null;
  // Osobisty sklep sprzedawcy (/s/:slug) wygląda jak sklep firmy — bez paska, asystenta i popupów Marketu.
  if (pathname.startsWith("/s/")) return null;
  // Asystent Suri (Sunny) na stronach klienta; nie w panelu sprzedawcy/operatora ani w koszyku (nie zasłania płatności).
  // SUNNY_ENABLED=false — asystent ukryty na życzenie właściciela (2026-09-07), do czasu doładowania salda AI.
  // Włączenie: zmień na true (nic więcej nie trzeba, kod asystenta zostaje w repo).
  // Włączony ponownie 2026-10-22: hub mkt-ai (OpenAI) odpowiada, saldo doładowane.
  const SUNNY_ENABLED = true;
  const assistant = SUNNY_ENABLED && !/^\/(sprzedawca|operator|koszyk|verify|potwierdz-zakup)/.test(pathname);
  return <><MobileAppNav /><PwaInstallPrompt /><BlackWeekendPopup />{assistant && <SuriChat />}</>;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode><BrowserRouter><RouteMeta /><SellerChrome /><React.Suspense fallback={<PageSkeleton />}><Routes>
    <Route path="/" element={<RootEntry />} /><Route path="/sklep" element={<MarketEnhanced />} /><Route path="/o-nas" element={<ONas />} /><Route path="/pomoc" element={<Pomoc />} /><Route path="/wiadomosci" element={<Wiadomosci />} /><Route path="/miasto" element={<CityLanding />} /><Route path="/miasto/:slug" element={<CityLanding />} /><Route path="/oze" element={<Navigate to="/miasto" replace />} /><Route path="/oze/:slug" element={<OzeRedirect />} /><Route path="/motoryzacja" element={<CategoryPortal mode="car" />} /><Route path="/nieruchomosci" element={<CategoryPortal mode="property" />} /><Route path="/szukaj" element={<AdvancedSearchUniversal />} /><Route path="/porownaj" element={<Compare />} /><Route path="/noclegi" element={<Noclegi />} /><Route path="/praca" element={<Praca />} /><Route path="/oferty/:temat/:miasto" element={<TematLokalny />} /><Route path="/dla-obiektow" element={<DlaObiektow />} /><Route path="/dla-partnerow" element={<DlaPartnerow />} /><Route path="/obserwowane" element={<Obserwowane />} /><Route path="/login" element={<Login />} /><Route path="/sso" element={<Sso />} /><Route path="/produkt/:id" element={<ProductRouter />} /><Route path="/oferta/:id" element={<ProductRouter />} /><Route path="/verify/:id" element={<VerifyRequest />} /><Route path="/koszyk" element={<Koszyk />} /><Route path="/zamowienia" element={<Zamowienia />} /><Route path="/rezerwacje" element={<Rezerwacje />} /><Route path="/odbior/:token" element={<Odbior />} /><Route path="/powiadomienia" element={<Powiadomienia />} /><Route path="/cennik" element={<Cennik />} /><Route path="/materialy" element={<Materialy />} /><Route path="/operator" element={<Operator />} /><Route path="/operator/verify" element={<OperatorVerify />} /><Route path="/operator/refundy-rezerwacji" element={<OperatorBookingRefundExceptions />} /><Route path="/portfel" element={<Portfel />} /><Route path="/konto" element={<Konto />} /><Route path="/sprzedawca" element={<SellerHome />} /><Route path="/sprzedawca/dolacz" element={<SellerJoin />} /><Route path="/sprzedawca/partner" element={<TradePartnerActivate />} /><Route path="/sprzedawca/partner/pulpit" element={<PartnerDashboard />} /><Route path="/sprzedawca/api" element={<SellerApi />} /><Route path="/sprzedawca/oferty" element={<SellerOffersRouter />} /><Route path="/sprzedawca/oferty/:offerId/edytuj" element={<SellerOfferEdit />} /><Route path="/sprzedawca/zamowienia" element={<SellerOrdersRouter />} /><Route path="/sprzedawca/rezerwacje" element={<SellerBookingsManage />} /><Route path="/sprzedawca/rezerwacje/operacje" element={<SellerResourceOperationsPage />} /><Route path="/sprzedawca/rezerwacje/grafiki" element={<SellerResourceSchedules />} /><Route path="/sprzedawca/rezerwacje/ustawienia/:offerId" element={<SellerBookingSetup />} /><Route path="/sprzedawca/wystaw" element={<SprzedawcaWystaw />} /><Route path="/sprzedawca/zapytania" element={<SellerLeads />} /><Route path="/sprzedawca/opinie" element={<SellerReviews />} /><Route path="/sprzedawca/puls" element={<SellerPulse />} /><Route path="/sprzedawca/odbior" element={<SellerPickup />} /><Route path="/sprzedawcy/:id" element={<SellerProfile />} /><Route path="/s/:slug" element={<SklepSprzedawcy />} /><Route path="/sprzedawca/sklep" element={<SellerSklep />} /><Route path="/potwierdz-zakup/:token" element={<SaleConfirmation />} /><Route path="/sprzedawca-klasyczny" element={<LegacySellerGate />} /><Route path="/sprzedawca/rozliczenia" element={<Rozliczenia />} /><Route path="*" element={<Navigate to="/" replace />} />
  </Routes></React.Suspense><AppChrome /></BrowserRouter></React.StrictMode>,
);
