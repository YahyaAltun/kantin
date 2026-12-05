-- =====================================================================
--  Kampüs Kantin · Supabase veritabanı kurulumu
--  Supabase panelinde: SQL Editor → New query → bu dosyanın TAMAMINI
--  yapıştır → Run. Tekrar çalıştırmak güvenlidir (var olanı bozmaz).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- PROFİLLER (her kullanıcı için ad + rol)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);

-- Kayıt olan herkese otomatik profil aç (rolü her zaman "customer")
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

-- ---------------------------------------------------------------------
-- AYARLAR (tek satır)
-- ---------------------------------------------------------------------
create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  canteen_name text not null default 'Kampüs Kantin',
  accepting_orders boolean not null default true,
  closed_message text not null default 'Kantin şu an sipariş almıyor. Lütfen daha sonra tekrar dene.',
  slots jsonb not null default '[
    {"id": "s1", "name": "1. Teneffüs", "time": null, "capacity": 40, "active": true, "sort": 1},
    {"id": "s2", "name": "2. Teneffüs", "time": null, "capacity": 40, "active": true, "sort": 2}
  ]'::jsonb
);
insert into public.settings (id) values (1) on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- MENÜ
-- ---------------------------------------------------------------------
create table if not exists public.categories (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  emoji text not null default '🍽️',
  sort int not null default 0
);

create table if not exists public.products (
  id text primary key default gen_random_uuid()::text,
  category_id text references public.categories (id) on delete set null,
  name text not null,
  description text not null default '',
  price numeric(10, 2) not null check (price >= 0),
  image_url text,
  emoji text not null default '🍽️',
  available boolean not null default true, -- false = tükendi
  active boolean not null default true,    -- false = menüde gizli
  options jsonb not null default '[]'::jsonb,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- SİPARİŞLER
-- ---------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  number int not null,
  code text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  user_name text not null,
  items jsonb not null,
  total numeric(10, 2) not null,
  slot_id text not null,
  slot_name text not null,
  pickup_date date not null,
  payment_method text not null check (payment_method in ('card_demo', 'pay_at_pickup')),
  payment_status text not null check (payment_status in ('paid', 'unpaid')),
  status text not null default 'received' check (status in ('received', 'preparing', 'ready', 'delivered', 'cancelled')),
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (pickup_date, number)
);
create index if not exists orders_created_at_idx on public.orders (created_at);
create index if not exists orders_user_idx on public.orders (user_id, created_at desc);

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists orders_touch on public.orders;
create trigger orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- ARAMA RAPORU (kişiyle eşleştirilmeden saklanır)
-- ---------------------------------------------------------------------
create table if not exists public.search_logs (
  id bigint generated always as identity primary key,
  term text not null check (char_length(term) between 1 and 60),
  normalized text not null check (char_length(normalized) between 1 and 60),
  result_count int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists search_logs_created_idx on public.search_logs (created_at);

create table if not exists public.product_requests (
  id bigint generated always as identity primary key,
  term text not null check (char_length(term) between 1 and 60),
  normalized text not null check (char_length(normalized) between 1 and 60),
  created_at timestamptz not null default now()
);
create index if not exists product_requests_created_idx on public.product_requests (created_at);

-- ---------------------------------------------------------------------
-- GÜVENLİK KURALLARI (Row Level Security)
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.search_logs enable row level security;
alter table public.product_requests enable row level security;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select using (id = auth.uid() or public.is_admin());

drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings for select using (true);
drop policy if exists settings_admin on public.settings;
create policy settings_admin on public.settings for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists categories_read on public.categories;
create policy categories_read on public.categories for select using (true);
drop policy if exists categories_admin on public.categories;
create policy categories_admin on public.categories for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists products_read on public.products;
create policy products_read on public.products for select using (true);
drop policy if exists products_admin on public.products;
create policy products_admin on public.products for all using (public.is_admin()) with check (public.is_admin());

-- Öğrenci sadece kendi siparişini görür; siparişi sadece kantin günceller.
-- Sipariş verme ve iptal, aşağıdaki kontrollü fonksiyonlarla yapılır.
drop policy if exists orders_read on public.orders;
create policy orders_read on public.orders for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists orders_admin_update on public.orders;
create policy orders_admin_update on public.orders for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists search_logs_insert on public.search_logs;
create policy search_logs_insert on public.search_logs for insert with check (true);
drop policy if exists search_logs_read on public.search_logs;
create policy search_logs_read on public.search_logs for select using (public.is_admin());

drop policy if exists product_requests_insert on public.product_requests;
create policy product_requests_insert on public.product_requests for insert with check (true);
drop policy if exists product_requests_read on public.product_requests;
create policy product_requests_read on public.product_requests for select using (public.is_admin());

grant usage on schema public to anon, authenticated;
grant select on public.settings, public.categories, public.products to anon, authenticated;
grant update on public.settings to authenticated;
grant insert, update, delete on public.categories, public.products to authenticated;
grant select, update on public.orders to authenticated;
grant select on public.profiles to authenticated;
grant insert on public.search_logs, public.product_requests to anon, authenticated;
grant select on public.search_logs, public.product_requests to authenticated;

-- ---------------------------------------------------------------------
-- FONKSİYONLAR
-- ---------------------------------------------------------------------

-- Teneffüs başına dolu yer sayısı (kimin sipariş verdiğini göstermez)
create or replace function public.slot_usage(p_date date)
returns table (slot_id text, n int)
language sql stable security definer set search_path = public as $$
  select o.slot_id, count(*)::int
  from public.orders o
  where o.pickup_date = p_date and o.status <> 'cancelled'
  group by o.slot_id
$$;

-- Sipariş ver: fiyatlar menüden hesaplanır (tarayıcıdan gelen fiyata güvenilmez),
-- tükenen ürün, kapasite ve sipariş alımı kontrol edilir, günlük sıra numarası verilir.
create or replace function public.place_order(
  p_items jsonb,
  p_slot_id text,
  p_payment_method text,
  p_note text default ''
) returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_name text;
  v_settings public.settings;
  v_slot jsonb;
  v_today date := (now() at time zone 'Europe/Istanbul')::date;
  v_now_time time := (now() at time zone 'Europe/Istanbul')::time;
  v_used int;
  v_item jsonb;
  v_prod public.products;
  v_group jsonb;
  v_sel jsonb;
  v_cid text;
  v_choice jsonb;
  v_opts jsonb;
  v_unit numeric;
  v_qty int;
  v_items jsonb := '[]'::jsonb;
  v_total numeric := 0;
  v_number int;
  v_order public.orders;
begin
  if v_uid is null then
    raise exception 'Devam etmek için giriş yapmalısın.';
  end if;
  select name into v_name from public.profiles where id = v_uid;

  if p_payment_method not in ('card_demo', 'pay_at_pickup') then
    raise exception 'Geçersiz ödeme yöntemi.';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Sepetin boş.';
  end if;
  if jsonb_array_length(p_items) > 30 then
    raise exception 'Sepette çok fazla ürün var.';
  end if;

  select * into v_settings from public.settings where id = 1;
  if not v_settings.accepting_orders then
    raise exception '%', coalesce(nullif(v_settings.closed_message, ''), 'Kantin şu an sipariş almıyor.');
  end if;

  select s into v_slot from jsonb_array_elements(v_settings.slots) s where s ->> 'id' = p_slot_id;
  if v_slot is null or not coalesce((v_slot ->> 'active')::boolean, false) then
    raise exception 'Seçtiğin teslim zamanı artık geçerli değil.';
  end if;
  if nullif(v_slot ->> 'time', '') is not null and v_now_time > (v_slot ->> 'time')::time then
    raise exception '% için sipariş süresi geçti.', v_slot ->> 'name';
  end if;

  -- Aynı anda gelen siparişlerde sıra numarası ve kapasite karışmasın
  perform pg_advisory_xact_lock(hashtext('kantin-order-' || v_today::text));

  select count(*) into v_used from public.orders
  where pickup_date = v_today and slot_id = p_slot_id and status <> 'cancelled';
  if v_used >= coalesce((v_slot ->> 'capacity')::int, 0) then
    raise exception '% doldu. Başka bir teslim zamanı seç.', v_slot ->> 'name';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into v_prod from public.products where id = v_item ->> 'productId';
    if not found or not v_prod.active then
      raise exception 'Sepetindeki bir ürün artık menüde yok. Sepeti kontrol et.';
    end if;
    if not v_prod.available then
      raise exception '"%" tükendi. Sepetten çıkarıp tekrar dene.', v_prod.name;
    end if;
    v_qty := (v_item ->> 'qty')::int;
    if v_qty is null or v_qty < 1 or v_qty > 20 then
      raise exception 'Geçersiz adet.';
    end if;

    v_opts := '[]'::jsonb;
    v_unit := v_prod.price;
    for v_group in select * from jsonb_array_elements(v_prod.options) loop
      select coalesce(o -> 'choiceIds', '[]'::jsonb) into v_sel
      from jsonb_array_elements(coalesce(v_item -> 'options', '[]'::jsonb)) o
      where o ->> 'groupId' = v_group ->> 'id'
      limit 1;
      v_sel := coalesce(v_sel, '[]'::jsonb);
      if coalesce((v_group ->> 'required')::boolean, false) and jsonb_array_length(v_sel) = 0 then
        raise exception '"%" için % seçmelisin.', v_prod.name, v_group ->> 'name';
      end if;
      if not coalesce((v_group ->> 'multiple')::boolean, false) and jsonb_array_length(v_sel) > 1 then
        raise exception '"%" için tek % seçebilirsin.', v_prod.name, v_group ->> 'name';
      end if;
      for v_cid in select jsonb_array_elements_text(v_sel) loop
        select c into v_choice from jsonb_array_elements(v_group -> 'choices') c where c ->> 'id' = v_cid;
        if v_choice is null then
          raise exception '"%" seçenekleri değişmiş. Ürünü sepetten çıkarıp tekrar ekle.', v_prod.name;
        end if;
        v_unit := v_unit + coalesce((v_choice ->> 'priceDelta')::numeric, 0);
        v_opts := v_opts || jsonb_build_array(jsonb_build_object(
          'groupId', v_group ->> 'id',
          'groupName', v_group ->> 'name',
          'choiceId', v_choice ->> 'id',
          'choiceName', v_choice ->> 'name',
          'priceDelta', coalesce((v_choice ->> 'priceDelta')::numeric, 0)
        ));
      end loop;
    end loop;

    v_unit := round(v_unit, 2);
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'productId', v_prod.id,
      'name', v_prod.name,
      'qty', v_qty,
      'unitPrice', v_unit,
      'options', v_opts,
      'lineTotal', round(v_unit * v_qty, 2)
    ));
    v_total := v_total + round(v_unit * v_qty, 2);
  end loop;

  select coalesce(max(number), 0) + 1 into v_number from public.orders where pickup_date = v_today;

  insert into public.orders (
    number, code, user_id, user_name, items, total, slot_id, slot_name, pickup_date,
    payment_method, payment_status, status, note
  ) values (
    v_number,
    lpad((floor(random() * 9000) + 1000)::int::text, 4, '0'),
    v_uid,
    coalesce(v_name, ''),
    v_items,
    v_total,
    p_slot_id,
    v_slot ->> 'name',
    v_today,
    p_payment_method,
    -- DENEME: kartla ödeme simüle edildiği için "ödendi" sayılır.
    -- Gerçek ödeme eklenince bu bilgi ödeme sağlayıcısının onayından gelecek.
    case when p_payment_method = 'card_demo' then 'paid' else 'unpaid' end,
    'received',
    left(coalesce(trim(p_note), ''), 200)
  )
  returning * into v_order;

  return v_order;
end $$;

-- Öğrenci, sipariş hazırlanmaya başlamadan iptal edebilir
create or replace function public.cancel_my_order(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.orders set status = 'cancelled'
  where id = p_id and user_id = auth.uid() and status = 'received';
  if not found then
    if exists (select 1 from public.orders where id = p_id and user_id = auth.uid()) then
      raise exception 'Sipariş hazırlanmaya başladığı için artık iptal edilemez.';
    end if;
    raise exception 'Sipariş bulunamadı.';
  end if;
end $$;

revoke all on function public.place_order(jsonb, text, text, text) from public, anon;
revoke all on function public.cancel_my_order(uuid) from public, anon;
grant execute on function public.place_order(jsonb, text, text, text) to authenticated;
grant execute on function public.cancel_my_order(uuid) to authenticated;
grant execute on function public.slot_usage(date) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------------
-- CANLI GÜNCELLEME (kantin ekranına sipariş anında düşsün)
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['orders', 'products', 'categories', 'settings'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- ÜRÜN FOTOĞRAFLARI (herkes görür, sadece kantin yükler)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists product_images_insert on storage.objects;
create policy product_images_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());
drop policy if exists product_images_update on storage.objects;
create policy product_images_update on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and public.is_admin());
drop policy if exists product_images_delete on storage.objects;
create policy product_images_delete on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and public.is_admin());
