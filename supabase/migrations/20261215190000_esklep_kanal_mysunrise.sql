-- Kanał „Sunrise Market” dla sklepów online z MySunrise (decyzja właściciela 15.12.2026: „przełącznik
-- w swoim sklepie z możliwością dodania do platformy Sunrise Market”).
-- Firma z MySunrise dostaje konto Partnera Handlowego (business, jej NIP); oferty mają
-- fulfillment_provider = 'mysunrise_sklep' i attributes.esklep_produkt_id / esklep_sklep_id.
-- Zasady Marketu bez zmian: prowizja 7,9% / 12,9%, cashback 3%, Ochrona Kupujących, wypłata po odbiorze.
-- commission_model = 'cashback_only' — towar firm zewnętrznych nie daje prowizji ambasadorskiej (§2c).

-- Dobór kategorii-liścia po nazwie produktu (sklep może ją potem zmienić w panelu).
create or replace function market.esklep_dobierz_kategorie(p_nazwa text)
returns text language sql stable security definer set search_path = '' as $$
  with slowa as (
    select distinct left(w, 5) s from regexp_split_to_table(lower(coalesce(p_nazwa, '')), '[^[:alnum:]ąćęłńóśźż]+') w
    where length(w) >= 4
  ), liscie as (
    select c.slug, lower(c.name || ' ' || coalesce(p.name, '')) nazwy, coalesce(r.slug, p.slug, c.slug) korzen
    from market.categories c
    left join market.categories p on p.id = c.parent_id
    left join market.categories r on r.id = p.parent_id
    where not exists (select 1 from market.categories k where k.parent_id = c.id)
  )
  select l.slug from liscie l, slowa
  where l.korzen not in ('noclegi', 'nieruchomosci', 'ogloszenia-lokalne', 'bilety-i-wydarzenia')
    and l.nazwy like '%' || slowa.s || '%'
  group by l.slug order by count(*) desc, length(l.slug) limit 1;
$$;
revoke all on function market.esklep_dobierz_kategorie(text) from public, anon, authenticated;

-- Zamówienie opłacone w Markecie z ofertami sklepu MySunrise → zamówienie w panelu sklepu.
-- Jedno wywołanie na (zamówienie, sklep). Pozycje idą z fulfillment_tasks (powstają po opłacie).
create or replace function market.esklep_przekaz_zamowienie()
returns trigger language plpgsql security definer set search_path = market, public, net, pg_temp as $$
declare r record; v_token text;
begin
  select value into v_token from market.internal_secrets where key = 'sunrise_pay_service_token';
  for r in
    select n.order_id, of2.attributes->>'esklep_sklep_id' sklep_id,
           jsonb_agg(jsonb_build_object('produkt_id', of2.attributes->>'esklep_produkt_id', 'nazwa', n.title,
                                        'ilosc', n.qty, 'cena', n.unit_price_gross, 'zadanie_id', n.id)) pozycje
    from nowe n join market.offers of2 on of2.id = n.offer_id
    where of2.fulfillment_provider = 'mysunrise_sklep'
    group by 1, 2
  loop
    perform net.http_post(
      url := 'https://lvmrhgpxhqvfuoftblky.supabase.co/functions/v1/esklep-kanal-wejscie',
      headers := jsonb_build_object('Content-Type', 'application/json', 'X-Sunrise-Service-Token', v_token),
      body := (select jsonb_build_object(
                 'kanal', 'sunrise_market', 'zamowienie_id', o.id, 'sklep_id', r.sklep_id, 'pozycje', r.pozycje,
                 'email', u.email, 'telefon', o.ship_phone,
                 'adres', jsonb_build_object('imie', o.ship_name, 'ulica', o.ship_street, 'kod', o.ship_postal, 'miasto', o.ship_city, 'kraj', o.ship_country),
                 'faktura', case when o.invoice_requested then jsonb_build_object('nazwa', o.invoice_company_name, 'nip', o.invoice_tax_id,
                                 'ulica', o.invoice_street, 'kod', o.invoice_postal, 'miasto', o.invoice_city) end,
                 'dostawa', o.shipping_method, 'utworzono', o.created_at)
               from market.orders o left join auth.users u on u.id = o.buyer_id where o.id = r.order_id),
      timeout_milliseconds := 30000);
  end loop;
  return null;
exception when others then
  raise warning 'esklep_przekaz_zamowienie: %', sqlerrm;
  return null;
end $$;
drop trigger if exists esklep_przekaz_zamowienie on market.fulfillment_tasks;
create trigger esklep_przekaz_zamowienie after insert on market.fulfillment_tasks
  referencing new table as nowe for each statement execute function market.esklep_przekaz_zamowienie();
