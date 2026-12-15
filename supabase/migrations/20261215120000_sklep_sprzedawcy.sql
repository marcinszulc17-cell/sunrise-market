-- Osobisty sklep sprzedawcy (2026-12-15, Marcin: „dajemy im dostęp do Marketu, ale też osobisty sklep
-- z naszym silnikiem płatności”; „wszystko ma działać w ekosystemie tak, jak było planowane w Markecie”).
--
-- Sklep to wizytówka sprzedawcy pod własnym adresem /s/:slug: jego logo, kolory, baner i tylko jego oferty.
-- Nie ma osobnego katalogu ani kasy — oferty to market.offers, a zakup idzie zwykłym koszykiem Marketu:
-- portfel Sunrise Pay (7,9%) albo karta Stripe (12,9%), cashback 3%, Ochrona Kupujących, prowizje bez zmian.
-- Te same oferty dalej są widoczne w całym Markecie.

create table if not exists market.seller_storefronts (
  seller_id uuid primary key references market.sellers(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  nazwa text not null,
  opis text,
  logo_url text,
  baner_url text,
  kolor_glowny text not null default '#E8891A' check (kolor_glowny ~ '^#[0-9a-fA-F]{6}$'),
  kolor_tla text not null default '#101012' check (kolor_tla ~ '^#[0-9a-fA-F]{6}$'),
  opublikowany boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Adresy zarezerwowane, żeby sklep nie podszywał się pod strony Marketu.
create or replace function market.storefront_slug_ok(p_slug text)
returns boolean language sql immutable as $$
  select p_slug ~ '^[a-z0-9][a-z0-9-]{1,40}$'
     and p_slug not in ('sunrise', 'sunrise-market', 'market', 'admin', 'operator', 'sklep', 'pomoc', 'regulamin', 'login', 'konto', 'koszyk')
$$;

alter table market.seller_storefronts enable row level security;
-- Odczyt i zapis tylko przez funkcje poniżej (security definer); bezpośredni dostęp zamknięty.
revoke all on market.seller_storefronts from anon, authenticated;

-- Publiczny sklep: dane wizytówki + aktywne, nietestowe oferty sprzedawcy (te same, co w wyszukiwarce).
create or replace function market.storefront_public(p_slug text, p_query text default null, p_limit int default 120, p_offset int default 0)
returns jsonb
language sql
stable
security definer
set search_path to 'market', 'public'
as $$
  select jsonb_build_object(
    'ok', true,
    'sklep', jsonb_build_object(
      'slug', f.slug, 'nazwa', f.nazwa, 'opis', f.opis, 'logo_url', f.logo_url, 'baner_url', f.baner_url,
      'kolor_glowny', f.kolor_glowny, 'kolor_tla', f.kolor_tla,
      'seller_id', s.id, 'seller_type', s.seller_type,
      'rating', coalesce(r.srednia_ocen, 0), 'reviews_count', coalesce(r.liczba_opinii, 0),
      'pickup_enabled', coalesce(s.pickup_enabled, false), 'phone_public', s.phone_public),
    'liczba', (select count(*) from market.offers o
                where o.seller_id = s.id and o.status = 'active' and coalesce(o.is_test, false) = false
                  and (p_query is null or trim(p_query) = '' or o.title ilike '%' || trim(p_query) || '%')),
    'kategorie', coalesce((
      select jsonb_agg(distinct c.name) from market.offers o join market.categories c on c.id = o.category_id
       where o.seller_id = s.id and o.status = 'active' and coalesce(o.is_test, false) = false), '[]'::jsonb),
    'oferty', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', o.id, 'title', o.title, 'price_gross', o.price_gross, 'image_url', o.image_url,
               'category', c.name, 'subscription', (o.attributes ? 'subscription')) order by o.created_at desc)
        from (select * from market.offers o
               where o.seller_id = s.id and o.status = 'active' and coalesce(o.is_test, false) = false
                 and (p_query is null or trim(p_query) = '' or o.title ilike '%' || trim(p_query) || '%')
               order by o.created_at desc
               limit least(greatest(coalesce(p_limit, 120), 1), 300) offset greatest(coalesce(p_offset, 0), 0)) o
        left join market.categories c on c.id = o.category_id), '[]'::jsonb))
  from market.seller_storefronts f
  join market.sellers s on s.id = f.seller_id and s.status = 'active'
  left join market.seller_reputation r on r.seller_id = s.id
  where f.slug = lower(trim(p_slug)) and f.opublikowany
$$;

-- Sklep zalogowanego sprzedawcy (do panelu). Brak wizytówki → propozycja z nazwy firmy.
create or replace function market.my_storefront()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'market', 'public'
as $$
declare v_s market.sellers%rowtype; v_f market.seller_storefronts%rowtype;
begin
  select * into v_s from market.sellers where auth_user_id = auth.uid() and status = 'active' order by created_at limit 1;
  if v_s.id is null then return jsonb_build_object('ok', false, 'error', 'brak_sprzedawcy'); end if;
  select * into v_f from market.seller_storefronts where seller_id = v_s.id;
  if v_f.seller_id is null then
    return jsonb_build_object('ok', true, 'istnieje', false,
      'propozycja', jsonb_build_object('nazwa', coalesce(nullif(v_s.legal_name, ''), 'Mój sklep'),
        'slug', left(trim(both '-' from regexp_replace(lower(translate(coalesce(v_s.legal_name, 'sklep'),
          'ąćęłńóśźżĄĆĘŁŃÓŚŹŻ', 'acelnoszzACELNOSZZ')), '[^a-z0-9]+', '-', 'g')), 40)));
  end if;
  return jsonb_build_object('ok', true, 'istnieje', true, 'sklep', to_jsonb(v_f));
end;
$$;

create or replace function market.save_my_storefront(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'market', 'public'
as $$
declare v_s uuid; v_slug text := lower(trim(coalesce(p->>'slug', '')));
begin
  select id into v_s from market.sellers where auth_user_id = auth.uid() and status = 'active' order by created_at limit 1;
  if v_s is null then return jsonb_build_object('ok', false, 'error', 'Najpierw aktywuj konto sprzedawcy'); end if;
  if not market.storefront_slug_ok(v_slug) then return jsonb_build_object('ok', false, 'error', 'Adres: małe litery, cyfry i myślniki (2–41 znaków)'); end if;
  if exists (select 1 from market.seller_storefronts where slug = v_slug and seller_id <> v_s) then
    return jsonb_build_object('ok', false, 'error', 'Ten adres jest już zajęty');
  end if;
  if coalesce(trim(p->>'nazwa'), '') = '' then return jsonb_build_object('ok', false, 'error', 'Podaj nazwę sklepu'); end if;

  insert into market.seller_storefronts as f (seller_id, slug, nazwa, opis, logo_url, baner_url, kolor_glowny, kolor_tla, opublikowany)
  values (v_s, v_slug, left(trim(p->>'nazwa'), 80), left(nullif(trim(p->>'opis'), ''), 1000),
          nullif(trim(p->>'logo_url'), ''), nullif(trim(p->>'baner_url'), ''),
          coalesce(nullif(p->>'kolor_glowny', ''), '#E8891A'), coalesce(nullif(p->>'kolor_tla', ''), '#101012'),
          coalesce((p->>'opublikowany')::boolean, false))
  on conflict (seller_id) do update set
    slug = excluded.slug, nazwa = excluded.nazwa, opis = excluded.opis, logo_url = excluded.logo_url,
    baner_url = excluded.baner_url, kolor_glowny = excluded.kolor_glowny, kolor_tla = excluded.kolor_tla,
    opublikowany = excluded.opublikowany, updated_at = now();
  return jsonb_build_object('ok', true, 'slug', v_slug);
end;
$$;

revoke all on function market.storefront_public(text, text, int, int) from public;
grant execute on function market.storefront_public(text, text, int, int) to anon, authenticated;
revoke all on function market.my_storefront() from public, anon;
grant execute on function market.my_storefront() to authenticated;
revoke all on function market.save_my_storefront(jsonb) from public, anon;
grant execute on function market.save_my_storefront(jsonb) to authenticated;
