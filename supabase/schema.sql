-- 互联圣诞小镇 Supabase 数据库建表脚本
-- 使用方式：打开 Supabase Dashboard -> SQL Editor -> 粘贴并运行本文件
-- 并创建一个名为 town-media 的 Public Storage Bucket

create table if not exists public.towns (
  id text primary key,
  name text not null default '我们的圣诞小镇',
  target_resident_count integer not null default 10,
  invite_passcode text,
  gift_pool_drawn_at timestamptz,
  gift_pool_round integer not null default 1,
  announcement text,
  registration_locked boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.residents (
  id text primary key,
  auth_token_hash text not null unique,
  recovery_pin_hash text,
  nickname text not null,
  real_name text not null default '',
  avatar_url text,
  inviter_id text references public.residents(id) on delete set null,
  inviter_name text,
  house_style text not null check (house_style in ('guangdong','hunan','jiangsu','shanghai','shandong','wuhan','beijing','hongkong','macau','taiwan','tokyo','osaka','kyoto','sapporo','south_china','jiangnan','north_china','japan','korea','europe','north_america')),
  ring_index integer not null default 0,
  slot_index integer not null,
  front_decor text not null default 'snowman',
  courtyard_decors jsonb not null default '[]'::jsonb,
  photo_url text,
  photo_caption text,
  bio_message text not null default '',
  poster_quote text not null default '',
  checkin_country text not null,
  checkin_province text not null default '',
  checkin_city text not null,
  city_lat double precision not null,
  city_lng double precision not null,
  location_source text not null default 'ip',
  resident_number integer not null,
  show_visitors boolean not null default true,
  doorstep_state jsonb not null default '{"snowSweptAt":null,"firewoodAddedAt":null,"footprintsAt":null,"mailboxNotes":[]}'::jsonb,
  created_at timestamptz not null default now(),
  unique (ring_index, slot_index)
);

create table if not exists public.invites (
  token text primary key,
  inviter_resident_id text references public.residents(id) on delete set null,
  inviter_name text not null default '镇长',
  custom_note text not null default '我在圣诞树旁边给你留了一个暖暖的位置，快来安家吧！',
  max_uses integer not null default 20,
  used_count integer not null default 0,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.visits (
  id text primary key,
  house_resident_id text not null references public.residents(id) on delete cascade,
  visitor_resident_id text references public.residents(id) on delete set null,
  visitor_name text not null,
  visitor_avatar text,
  visitor_city text,
  visit_count integer not null default 1,
  doorstep_action text,
  doorstep_note text,
  last_visited_at timestamptz not null default now()
);

create index if not exists idx_visits_house on public.visits (house_resident_id, last_visited_at desc);

create table if not exists public.tree_messages (
  id text primary key,
  author_id text references public.residents(id) on delete set null,
  author_name text not null,
  author_avatar text,
  ornament_type text not null,
  memory_tag text not null default '',
  content text not null,
  image_url text,
  unlock_at timestamptz,
  reactions_json jsonb not null default '{}'::jsonb,
  tree_anchor_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.gifts (
  id text primary key,
  sender_id text references public.residents(id) on delete set null,
  sender_name text not null,
  recipient_id text references public.residents(id) on delete set null,
  recipient_name text,
  is_anonymous boolean not null default false,
  secret_hint text,
  box_style text not null default 'crimson',
  gift_type text not null check (gift_type in ('coupon','memory_capsule','courtyard_decor')),
  payload_json jsonb not null default '{}'::jsonb,
  claimed_by_id text references public.residents(id) on delete set null,
  claimed_by_name text,
  opened_at timestamptz,
  guess_result_json jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.memories (
  id text primary key,
  author_id text references public.residents(id) on delete set null,
  author_name text not null,
  memory_date text not null,
  title text not null,
  story text not null default '',
  image_url text,
  location_name text,
  location_city text,
  location_lat double precision,
  location_lng double precision,
  created_at timestamptz not null default now()
);

insert into public.towns (id, name, target_resident_count)
values ('main-town', '我们的圣诞小镇', 10)
on conflict (id) do nothing;

-- Migration helper for existing databases:
alter table public.residents add column if not exists show_visitors boolean not null default true;
alter table public.residents add column if not exists doorstep_state jsonb not null default '{"snowSweptAt":null,"firewoodAddedAt":null,"footprintsAt":null,"footprintCoords":[],"mailboxNotes":[]}'::jsonb;
alter table public.towns add column if not exists gift_pool_drawn_at timestamptz;
alter table public.towns add column if not exists gift_pool_round integer not null default 1;
alter table public.residents add column if not exists poster_quote text not null default '';
alter table public.residents add column if not exists real_name text not null default '';
alter table public.memories add column if not exists location_name text;
alter table public.memories add column if not exists location_city text;
alter table public.memories add column if not exists location_lat double precision;
alter table public.memories add column if not exists location_lng double precision;
alter table public.towns add column if not exists announcement text;
alter table public.towns add column if not exists registration_locked boolean not null default false;
