-- =====================================================================
-- KOSTÜ BASE — Kampüs Kulüp & Ortak Alan Yönetim Portalı
-- Supabase / PostgreSQL şeması
--
-- Kurulum: Supabase Dashboard > SQL Editor > New query > bu dosyayı
--          yapıştır > Run. Ardından seed_data.sql'i çalıştır.
-- Yeniden çalıştırılabilir (idempotent); mevcut veriyi korur.
--
-- Mimari: Tüm tablolarda RLS açık. Okuma RLS politikalarıyla, yazma ise
--         yalnızca SECURITY DEFINER RPC fonksiyonlarıyla yapılır (yetki
--         kontrolü fonksiyonun içinde). E-postalar hiçbir herkese açık
--         görünümde yer almaz; öğrenci adları misafire kısaltılır.
-- =====================================================================

begin;

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;   -- HMAC (QR imzası)
create extension if not exists btree_gist with schema extensions; -- EXCLUDE USING gist

-- =====================================================================
-- 0. ESKİ PROTOTİP ŞEMASINDAN GEÇİŞ
-- İlk prototipin tabloları (clubs.category sütunu yok) bulunursa HİÇBİR
-- VERİ SİLİNMEDEN "legacy_v0" şemasına taşınır.
-- =====================================================================
do $$
declare
  r record;
  v_tables text[] := array['profiles','clubs','committees','club_members','events','event_registrations',
    'event_feedback','club_comments','venues','equipment','reservations','reservation_equipment',
    'audit_log','announcements','notifications','tasks','sks_messages'];
begin
  if to_regclass('public.clubs') is not null and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'clubs' and column_name = 'category'
  ) then
    create schema if not exists legacy_v0;
    for r in select c.relname, c.relkind from pg_class c join pg_namespace n on n.oid = c.relnamespace
             where n.nspname = 'public' and c.relkind in ('v','m')
               and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e') loop
      execute format('alter %s public.%I set schema legacy_v0',
        case r.relkind when 'm' then 'materialized view' else 'view' end, r.relname);
    end loop;
    for r in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
             where n.nspname = 'public' and c.relkind = 'r' and c.relname = any (v_tables) loop
      execute format('alter table public.%I set schema legacy_v0', r.relname);
    end loop;
    -- Eski fonksiyonlar (tetikleyiciler ve eklenti fonksiyonları hariç)
    for r in select p.oid::regprocedure::text as sig from pg_proc p
             join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.prokind = 'f'
               and p.prorettype not in ('trigger'::regtype, 'event_trigger'::regtype)
               and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') loop
      execute format('alter function %s set schema legacy_v0', r.sig);
    end loop;
    -- Eski tablolara yazan kayıt tetikleyicileri yeni kayıtları bozar; bağlantısı
    -- kaldırılır (fonksiyonun kendisi kalır). Yenisi 3. bölümde kurulur.
    for r in select tg.tgname from pg_trigger tg join pg_proc p on p.oid = tg.tgfoid
             join pg_namespace n on n.oid = p.pronamespace
             where tg.tgrelid = 'auth.users'::regclass and not tg.tgisinternal and n.nspname = 'public' loop
      execute format('drop trigger %I on auth.users', r.tgname);
      raise notice 'Eski auth.users tetikleyicisi kaldırıldı: %', r.tgname;
    end loop;
    raise notice 'Eski prototip tabloları legacy_v0 şemasına taşındı (veri korunur).';
  end if;
end $$;

-- =====================================================================
-- 1. TABLOLAR
-- =====================================================================
do $$ begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where t.typname = 'global_role' and n.nspname = 'public') then
    create type public.global_role as enum ('student', 'academic_advisor', 'sks_admin', 'super_admin');
  end if;
end $$;
-- v1.5: süper admin. Var olan türe eklenen değer aynı işlem içinde kullanılamaz; bu yüzden aşağıdaki
-- fonksiyonlar bu rolü metin olarak karşılaştırır (global_role::text).
alter type public.global_role add value if not exists 'super_admin';

-- Kurumsal roller profiles.global_role'da; kulüp içi roller (club_president,
-- committee_head, committee_member ...) club_members.role'dadır.
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  email        text not null unique,
  full_name    text not null,
  student_no   text unique,
  faculty      text,
  department   text,
  class_level  text,
  global_role  public.global_role not null default 'student',
  avatar_color text not null default 'emerald',
  created_at   timestamptz not null default now(),
  constraint student_no_format check (student_no is null or student_no ~ '^[0-9]{9}$'),
  constraint email_domain check (email ~* '^[^@\s]+@(ogrenci\.)?kocaelisaglik\.edu\.tr$')
);

create table if not exists public.clubs (
  id            bigint generated by default as identity primary key,
  name          text not null,
  slug          text unique,
  category      text not null default 'Genel',
  description   text,
  vision        text,
  logo_emoji    text not null default '🎓',
  accent        text not null default 'emerald',
  founder_id    uuid references public.profiles (id) on delete restrict,
  president_id  uuid references public.profiles (id) on delete restrict,
  advisor_id    uuid references public.profiles (id) on delete restrict,
  advisor_name  text,
  document_url  text,
  status        text not null default 'PENDING_ADVISOR'
                check (status in ('PENDING_ADVISOR','PENDING_SKS','ACTIVE','REVISION','REJECTED','CLOSED')),
  review_note   text,
  created_at    timestamptz not null default now()
);
alter table public.clubs add column if not exists faculty text;
alter table public.clubs add column if not exists logo_url text;
alter table public.clubs add column if not exists founded_on date;
alter table public.clubs add column if not exists founding_members text[] not null default '{}';

create table if not exists public.committees (
  id          bigint generated by default as identity primary key,
  club_id     bigint not null references public.clubs (id) on delete restrict,
  name        text not null,
  description text,
  head_id     uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (club_id, name)
);

create table if not exists public.club_members (
  id             bigint generated by default as identity primary key,
  club_id        bigint not null references public.clubs (id) on delete restrict,
  user_id        uuid   not null references public.profiles (id) on delete cascade,
  committee_id   bigint references public.committees (id) on delete set null,
  role           text not null default 'member'
                 check (role in ('president','vice_president','committee_head','committee_member','member')),
  status         text not null default 'ACTIVE' check (status in ('PENDING','ACTIVE','REMOVED')),
  removal_reason text,
  removal_detail text,
  joined_at      timestamptz not null default now(),
  unique (club_id, user_id)
);
-- Bir kulübün aynı anda tek başkanı olabilir
create unique index if not exists one_president_per_club
  on public.club_members (club_id) where (role = 'president' and status = 'ACTIVE');

create table if not exists public.events (
  id                   bigint generated by default as identity primary key,
  club_id              bigint not null references public.clubs (id) on delete restrict,
  committee_id         bigint references public.committees (id) on delete set null,
  title                text not null,
  description          text,
  category             text not null default 'Etkinlik',
  start_time           timestamptz not null,
  end_time             timestamptz not null,
  location             text,
  quota                integer not null default 30 check (quota > 0),
  outbound_point       text,
  outbound_time        timestamptz,
  return_point         text,
  return_time          timestamptz,
  service_quota_out    integer not null default 0 check (service_quota_out >= 0),
  service_quota_return integer not null default 0 check (service_quota_return >= 0),
  poster_url           text,
  status               text not null default 'PENDING_ADVISOR'
                       check (status in ('DRAFT','PENDING_ADVISOR','PENDING_SKS','APPROVED','REJECTED')),
  review_note          text,
  created_by           uuid references public.profiles (id) on delete set null,
  created_at           timestamptz not null default now(),
  constraint event_time_order check (end_time > start_time)
);
-- FG-06: gidişin varış noktası ve dönüşün kalkış noktası ayrı tutulur
alter table public.events add column if not exists outbound_arrival text;
alter table public.events add column if not exists return_departure text;
alter table public.events add column if not exists mode text not null default 'Yüz yüze';

create table if not exists public.event_registrations (
  id               bigint generated by default as identity primary key,
  event_id         bigint not null references public.events (id) on delete restrict,
  user_id          uuid   not null references public.profiles (id) on delete cascade,
  outbound_service boolean not null default false,
  return_service   boolean not null default false,
  status           text not null default 'CONFIRMED' check (status in ('CONFIRMED','WAITLIST','CANCELLED')),
  attended         boolean not null default false,
  attended_at      timestamptz,
  created_at       timestamptz not null default now(),
  unique (event_id, user_id)
);

create table if not exists public.event_feedback (
  id         bigint generated by default as identity primary key,
  event_id   bigint not null references public.events (id) on delete restrict,
  user_id    uuid   not null references public.profiles (id) on delete cascade,
  rating     smallint not null check (rating between 1 and 5),
  comment    text,
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);

create table if not exists public.club_comments (
  id         bigint generated by default as identity primary key,
  club_id    bigint not null references public.clubs (id) on delete restrict,
  user_id    uuid   not null references public.profiles (id) on delete cascade,
  content    text not null,
  hidden     boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.venues (
  id        bigint generated by default as identity primary key,
  name      text not null unique,
  kind      text not null default 'Salon',
  capacity  integer not null default 0
);

create table if not exists public.equipment (
  id            bigint generated by default as identity primary key,
  name          text not null unique,
  total_qty     integer not null default 0 check (total_qty >= 0),
  available_qty integer not null default 0 check (available_qty >= 0)
);

create table if not exists public.reservations (
  id           bigint generated by default as identity primary key,
  club_id      bigint not null references public.clubs (id) on delete restrict,
  event_id     bigint references public.events (id) on delete set null,
  venue_id     bigint not null references public.venues (id) on delete restrict,
  requested_by uuid references public.profiles (id) on delete set null,
  start_time   timestamptz not null,
  end_time     timestamptz not null,
  time_range   tstzrange generated always as (tstzrange(start_time, end_time, '[)')) stored,
  status       text not null default 'PENDING_SKS' check (status in ('PENDING_SKS','APPROVED','REJECTED')),
  note         text,
  created_at   timestamptz not null default now(),
  constraint reservation_time_order check (end_time > start_time)
);

-- FG-11 / TR-05: aynı salon + kesişen saat için yalnızca TEK onaylı kayıt
alter table public.reservations drop constraint if exists reservations_no_overlap;
alter table public.reservations add constraint reservations_no_overlap
  exclude using gist (venue_id with =, time_range with &&) where (status = 'APPROVED');

create table if not exists public.reservation_equipment (
  id             bigint generated by default as identity primary key,
  reservation_id bigint not null references public.reservations (id) on delete cascade,
  equipment_id   bigint not null references public.equipment (id) on delete restrict,
  qty            integer not null default 1 check (qty > 0),
  custody_status text not null default 'REQUESTED' check (custody_status in ('REQUESTED','DELIVERED','RETURNED')),
  unique (reservation_id, equipment_id)
);
alter table public.reservation_equipment add column if not exists delivered_at timestamptz;
alter table public.reservation_equipment add column if not exists returned_at  timestamptz;

create table if not exists public.audit_log (
  id          bigint generated by default as identity primary key,
  actor_id    uuid references public.profiles (id) on delete set null,
  actor_name  text,
  action      text not null,
  target_type text,
  target_id   text,
  detail      text,
  created_at  timestamptz not null default now()
);

create table if not exists public.announcements (
  id         bigint generated by default as identity primary key,
  club_id    bigint references public.clubs (id) on delete cascade,
  title      text not null,
  body       text,
  pinned     boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- Kişiye özel bildirimler (onay sonuçları, yedekten terfi, danışman notları)
create table if not exists public.notifications (
  id         bigint generated by default as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  sender     text not null default 'KOSTÜ Base',
  title      text not null,
  body       text,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);

-- Komite görev panosu (Kanban)
create table if not exists public.tasks (
  id              bigint generated by default as identity primary key,
  club_id         bigint not null references public.clubs (id) on delete restrict,
  committee_id    bigint references public.committees (id) on delete set null,
  event_id        bigint references public.events (id) on delete set null,
  title           text not null,
  description     text,
  assignee_id     uuid references public.profiles (id) on delete set null,
  due_date        date,
  status          text not null default 'TODO' check (status in ('TODO','IN_PROGRESS','SUBMITTED','DONE')),
  submission_note text,
  submission_path text,
  submitted_at    timestamptz,
  created_by      uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now()
);

-- Kulüp/danışman -> SKS yazışmaları (SKS Gelen Kutusu)
create table if not exists public.sks_messages (
  id         bigint generated by default as identity primary key,
  club_id    bigint not null references public.clubs (id) on delete restrict,
  sender_id  uuid references public.profiles (id) on delete set null,
  subject    text not null,
  body       text not null,
  status     text not null default 'OPEN' check (status in ('OPEN','ANSWERED','CLOSED')),
  reply      text,
  replied_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---- v1.1 eklemeleri ----
alter table public.clubs add column if not exists contact_email  text;                          -- kulübün ortak adresi
alter table public.clubs add column if not exists socials        jsonb  not null default '{}';  -- {"instagram":"https://..."}
alter table public.clubs add column if not exists activity_areas text[] not null default '{}';
alter table public.clubs add column if not exists secretary_id   uuid references public.profiles (id) on delete set null;
alter table public.clubs add column if not exists updated_at     timestamptz not null default now();
alter table public.events add column if not exists approved_at timestamptz;
alter table public.events add column if not exists gallery     text[] not null default '{}';
alter table public.events add column if not exists venue_id    bigint references public.venues (id) on delete restrict;
alter table public.events drop constraint if exists events_status_check;
alter table public.events add constraint events_status_check
  check (status in ('DRAFT','PENDING_ADVISOR','PENDING_SKS','APPROVED','REJECTED','CANCELLED'));
alter table public.announcements add column if not exists expires_at date;
alter table public.event_feedback add column if not exists hidden boolean not null default false;
alter table public.reservations alter column venue_id drop not null; -- salonsuz ekipman talebi
alter table public.reservations add column if not exists purpose text;
alter table public.tasks add column if not exists submission_bucket text not null default 'club-documents';
alter table public.notifications add column if not exists pushed_at timestamptz;

-- Portala henüz kayıt olmamış öğrenciler için bekleyen kadro ataması.
-- Öğrenci numaralı kurumsal e-postasıyla kayıt olunca üyeliğe dönüşür.
create table if not exists public.club_invites (
  id           bigint generated by default as identity primary key,
  club_id      bigint not null references public.clubs (id) on delete restrict,
  student_no   text not null check (student_no ~ '^[0-9]{9}$'),
  full_name    text,
  role         text not null check (role in ('president','vice_president','committee_head','committee_member','member')),
  committee_id bigint references public.committees (id) on delete set null,
  created_at   timestamptz not null default now(),
  unique (club_id, student_no)
);

-- Danışmanın kulübe gönderdiği duyuruların geçmişi
create table if not exists public.advisor_notes (
  id         bigint generated by default as identity primary key,
  club_id    bigint not null references public.clubs (id) on delete restrict,
  sender_id  uuid references public.profiles (id) on delete set null,
  scope      text not null,
  title      text not null,
  body       text,
  created_at timestamptz not null default now()
);

create table if not exists public.push_subscriptions (
  id         bigint generated by default as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);

-- ---- v1.2 eklemeleri ----
alter table public.sks_messages add column if not exists read_at    timestamptz; -- SKS mesajı ilk açtığında
alter table public.club_invites add column if not exists department text;

-- Danışman ve SKS kararları. Onaylı etkinliğin satırı herkese açık olduğundan not orada tutulmaz.
create table if not exists public.event_reviews (
  id          bigint generated by default as identity primary key,
  event_id    bigint not null references public.events (id) on delete restrict,
  stage       text not null check (stage in ('advisor','sks')),
  decision    text not null check (decision in ('approve','revise','reject')),
  note        text,
  reviewer_id uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
-- İlk kurulumda geçmiş kararlar denetim kaydından aktarılır; events.review_note artık kullanılmaz
insert into public.event_reviews (event_id, stage, decision, note, reviewer_id, created_at)
  select e.id, split_part(l.action, '_', 1), split_part(l.action, ':', 2), nullif(trim(l.detail), ''), l.actor_id, l.created_at
  from public.audit_log l join public.events e on e.id::text = l.target_id
  where l.action ~ '^(advisor|sks)_review_event:(approve|revise|reject)$' and not exists (select 1 from public.event_reviews)
  order by l.id;
-- Denetim kaydında izi olmayan eski not da karar geçmişine alınır; yalnızca kopyası bulunan not etkinlik satırından kaldırılır (kayıp olmaz)
insert into public.event_reviews (event_id, stage, decision, note, created_at)
  select e.id, case e.status when 'PENDING_SKS' then 'advisor' else 'sks' end,
    case when e.status in ('PENDING_SKS','APPROVED','CANCELLED') then 'approve' when e.status = 'REJECTED' then 'reject' else 'revise' end,
    trim(e.review_note), coalesce(e.approved_at, e.created_at)
  from public.events e
  where coalesce(trim(e.review_note), '') <> ''
    and not exists (select 1 from public.event_reviews v where v.event_id = e.id and v.note = trim(e.review_note));
update public.events e set review_note = null
  where e.review_note is not null
    and (trim(e.review_note) = '' or exists (select 1 from public.event_reviews v where v.event_id = e.id and v.note = trim(e.review_note)));
-- Aktif kulübün satırı da herkese açıktır: not ve kurucu numaraları önce yalnızca SKS'nin okuduğu denetim kaydına kopyalanır
insert into public.audit_log (actor_name, action, target_type, target_id, detail)
  select 'KOSTÜ Base', 'club_private_info', 'club', c.id::text,
    concat_ws(' · ', nullif(trim(c.review_note), ''), nullif(array_to_string(c.founding_members, ', '), ''))
  from public.clubs c
  where c.status = 'ACTIVE' and (coalesce(trim(c.review_note), '') <> '' or c.founding_members <> '{}');
update public.clubs set review_note = null, founding_members = '{}' where status = 'ACTIVE' and (review_note is not null or founding_members <> '{}');

-- ---- v1.3 eklemeleri ----
alter table public.notifications add column if not exists link       text; -- bildirime basınca açılan portal sayfası
alter table public.notifications add column if not exists remind_key text; -- aynı hatırlatma kişiye bir kez gider

-- Salon/ekipman kararının gerekçesi. Komite başkanı talebi görür ama gerekçeyi okuyamaz; bu yüzden talep satırında durmaz.
create table if not exists public.reservation_reviews (
  id             bigint generated by default as identity primary key,
  reservation_id bigint not null references public.reservations (id) on delete restrict,
  decision       text not null check (decision in ('approve','reject')),
  note           text,
  reviewer_id    uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now()
);
-- Eski notlar önce buraya kopyalanır; yalnızca kopyası bulunan not talep satırından kaldırılır (kayıp olmaz)
insert into public.reservation_reviews (reservation_id, decision, note)
  select r.id, case r.status when 'APPROVED' then 'approve' else 'reject' end, trim(r.note)
  from public.reservations r
  where coalesce(trim(r.note), '') not in ('', 'Etkinlik talebi iptal edildi')
    and not exists (select 1 from public.reservation_reviews v where v.reservation_id = r.id and v.note = trim(r.note));
update public.reservations r set note = null
  where r.note is not null and exists (select 1 from public.reservation_reviews v where v.reservation_id = r.id and v.note = trim(r.note));

-- Etkinlik Sonuç Bildirimi (Öğrenci Kulüpleri Yönergesi m.7, EK-6)
create table if not exists public.event_reports (
  event_id          bigint primary key references public.events (id) on delete restrict,
  summary           text not null,
  speakers          text,
  partners          text,
  participant_count integer not null check (participant_count >= 0),
  certificate_count integer not null default 0 check (certificate_count >= 0),
  cash_income       numeric(12,2) not null default 0 check (cash_income >= 0),
  in_kind_income    text,
  status            text not null default 'SUBMITTED' check (status in ('SUBMITTED','REVISION','APPROVED')),
  review_note       text,
  submitted_by      uuid references public.profiles (id) on delete set null,
  submitted_at      timestamptz not null default now(),
  reviewed_by       uuid references public.profiles (id) on delete set null,
  reviewed_at       timestamptz
);

-- Karar defteri: genel kurul, yönetim kurulu ve denetim kurulu toplantıları (Yönerge m.11, 14, 16, 20)
create table if not exists public.club_meetings (
  id             bigint generated by default as identity primary key,
  club_id        bigint not null references public.clubs (id) on delete restrict,
  kind           text not null check (kind in ('general','board','audit')),
  held_on        date not null,
  attendee_count integer check (attendee_count >= 0),
  decisions      text not null,
  created_by     uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now()
);

-- ---- v1.4 eklemeleri ----
-- Etkinlik ve kulüp tanıtım videosu: dosya değil, YouTube ve Instagram bağlantısı saklanır; ikisi birlikte bulunabilir
alter table public.events add column if not exists video_youtube   text;
alter table public.events add column if not exists video_instagram text;
alter table public.clubs  add column if not exists video_youtube   text;
alter table public.clubs  add column if not exists video_instagram text;
alter table public.announcements add column if not exists image_url text;
-- SKS'nin kapattığı hesap; yeniden açılınca ikisi de boşalır
alter table public.profiles add column if not exists closed_at     timestamptz;
alter table public.profiles add column if not exists closed_reason text;

-- ---- v1.6 eklemeleri ----
-- Süper adminin değiştirdiği görsel, metin, iletişim bilgisi ve listeler. Satırı olmayan ayar koddaki varsayılanını kullanır (lib/site.ts).
create table if not exists public.site_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

-- SRS 3.8: bağlı kayıtlar zincirleme silinmez (kişisel bildirim ve abonelikler hariç)
do $$ declare r record; begin
  for r in select c.conname, t.relname as tbl, a.attname as col, f.relname as ref
    from pg_constraint c join pg_class t on t.oid = c.conrelid join pg_class f on f.oid = c.confrelid
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confdeltype = 'c' and c.connamespace = 'public'::regnamespace
      and t.relname in ('club_members','event_registrations','event_feedback','club_comments','reservation_equipment','announcements')
  loop
    execute format('alter table public.%I drop constraint %I, add constraint %I foreign key (%I) references public.%I (id) on delete restrict',
      r.tbl, r.conname, r.conname, r.col, r.ref);
  end loop;
end $$;

-- QR imza anahtarı: API'ye kapalı şemada, istemci hiçbir zaman göremez
create schema if not exists private;
revoke all on schema private from public;
create table if not exists private.app_secrets (key text primary key, value text not null);
insert into private.app_secrets (key, value)
  values ('qr_hmac', gen_random_uuid()::text || gen_random_uuid()::text)
  on conflict (key) do nothing;

-- Hatırlatmaların son çalışma zamanı
create table if not exists private.app_state (key text primary key, at timestamptz not null);

-- Süper adminin açtığı hesabın adı ve rolü burada bekler; hesap oluşunca kayıt tetikleyicisi satırı tüketir.
-- Rol, kayıt olan kişinin değiştirebildiği bir alandan okunmaz; tek kullanımlık anahtarı bilmeyen kendine rol veremez.
create table if not exists private.new_accounts (
  email      text primary key,
  full_name  text not null,
  role       text not null,
  ticket     uuid not null default gen_random_uuid(),
  created_by uuid,
  created_at timestamptz not null default now()
);

create index if not exists events_club_idx    on public.events (club_id);
create index if not exists events_status_idx  on public.events (status, start_time);
create index if not exists reg_event_idx      on public.event_registrations (event_id, status);
create index if not exists reg_user_idx       on public.event_registrations (user_id);
create index if not exists members_user_idx   on public.club_members (user_id);
create index if not exists feedback_event_idx on public.event_feedback (event_id);
create index if not exists comments_club_idx  on public.club_comments (club_id);
create index if not exists notif_user_idx     on public.notifications (user_id, id desc);
create index if not exists tasks_club_idx     on public.tasks (club_id);
create index if not exists reviews_event_idx  on public.event_reviews (event_id, id desc);
create index if not exists res_reviews_idx    on public.reservation_reviews (reservation_id, id desc);
create index if not exists meetings_club_idx  on public.club_meetings (club_id, held_on desc);
create unique index if not exists notif_remind_idx on public.notifications (user_id, remind_key);

-- =====================================================================
-- 2. YETKİ YARDIMCILARI
-- =====================================================================
-- Kapatılan hesabın elindeki oturum belirteci bir süre daha geçerli kalır; yetkisi o anda biter
create or replace function public._account_closed()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and closed_at is not null);
$$;

-- Süper admin, SKS yetkilisinin bütün yetkilerini taşır
create or replace function public.is_sks()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
                 where id = (select auth.uid()) and global_role::text in ('sks_admin','super_admin') and closed_at is null);
$$;

create or replace function public.is_super()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
                 where id = (select auth.uid()) and global_role::text = 'super_admin' and closed_at is null);
$$;

create or replace function public.my_club_role(p_club_id bigint)
returns text language sql stable security definer set search_path = '' as $$
  select role from public.club_members
  where club_id = p_club_id and user_id = (select auth.uid()) and status = 'ACTIVE' and not public._account_closed() limit 1;
$$;

-- Etkinlik/rezervasyon/yoklama yetkisi
create or replace function public.can_manage_club(p_club_id bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_sks()
      or coalesce(public.my_club_role(p_club_id) in ('president','vice_president','committee_head'), false);
$$;

-- Yönetim kadrosu (komite üyeleri dahil)
create or replace function public.is_club_staff(p_club_id bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_sks() or coalesce(public.my_club_role(p_club_id) <> 'member', false);
$$;

create or replace function public.is_club_lead(p_club_id bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_sks() or coalesce(public.my_club_role(p_club_id) in ('president','vice_president'), false);
$$;

create or replace function public.is_advisor_of(p_club_id bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.clubs where id = p_club_id and advisor_id = (select auth.uid())) and not public._account_closed();
$$;

-- Mekân ve ekipman modülü (FG-11): SKS, akademik danışman, kulüp başkanı, başkan yardımcısı ve komite başkanı
create or replace function public.can_use_reservations()
returns boolean language sql stable security definer set search_path = '' as $$
  select not public._account_closed() and (
      exists (select 1 from public.profiles where id = (select auth.uid()) and global_role::text in ('sks_admin','super_admin','academic_advisor'))
      or exists (select 1 from public.club_members where user_id = (select auth.uid()) and status = 'ACTIVE'
                 and role in ('president','vice_president','committee_head'))
      or exists (select 1 from public.clubs where advisor_id = (select auth.uid())));
$$;

-- Rol gerektirmeyen yazmalar (kayıt, yorum, başvuru, profil, görev teslimi) kapalı hesap için tablo düzeyinde durur
create or replace function public._open_accounts_only()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public._account_closed() then
    raise exception 'Bu hesap kapatılmış. Bilgi için % adresine yazın.',
      coalesce((select s.value #>> '{}' from public.site_settings s where s.key = 'email'), 'sks@kocaelisaglik.edu.tr');
  end if;
  return null;
end;
$$;
do $$ declare t text; begin
  foreach t in array array['profiles','clubs','club_members','event_registrations','event_feedback','club_comments','tasks','push_subscriptions'] loop
    execute format('drop trigger if exists open_accounts_only on public.%I', t);
    execute format('create trigger open_accounts_only before insert or update or delete on public.%I for each statement execute function public._open_accounts_only()', t);
  end loop;
end $$;

create or replace function public.can_read_document(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_sks()
    or exists (select 1 from public.clubs c where c.document_url = p_path
               and (c.founder_id = (select auth.uid()) or c.advisor_id = (select auth.uid())))
    or exists (select 1 from public.tasks t where t.submission_path = p_path
               and (public.is_club_staff(t.club_id) or public.is_advisor_of(t.club_id)));
$$;

create or replace function public._log(p_action text, p_ttype text, p_tid text, p_detail text)
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_log (actor_id, actor_name, action, target_type, target_id, detail)
  values ((select auth.uid()), (select full_name from public.profiles where id = (select auth.uid())),
          p_action, p_ttype, p_tid, p_detail);
$$;

-- Önceki sürümün bağlantısız imzaları kalırsa çağrı belirsizleşir
drop function if exists public._notify(uuid, text, text, text);
drop function if exists public._notify_club(bigint, text[], text, text, text);
drop function if exists public._notify_sks(text, text);

create or replace function public._notify(p_user uuid, p_title text, p_body text, p_link text, p_sender text default 'KOSTÜ Base')
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, title, body, link, sender)
  select p_user, p_title, p_body, p_link, p_sender where p_user is not null;
$$;

create or replace function public._notify_club(p_club_id bigint, p_roles text[], p_title text, p_body text, p_link text, p_sender text default 'KOSTÜ Base')
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, title, body, link, sender)
  select user_id, p_title, p_body, p_link, p_sender from public.club_members
  where club_id = p_club_id and status = 'ACTIVE' and role = any (p_roles) and user_id is distinct from (select auth.uid());
$$;

create or replace function public._notify_sks(p_title text, p_body text, p_link text)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, title, body, link)
  select id, p_title, p_body, p_link from public.profiles where global_role::text in ('sks_admin','super_admin');
$$;

-- Kararı talebi açana, kulüp başkanına ve yardımcısına bildirir. Not yalnızca okumaya yetkili olana yazılır:
-- SKS, akademik danışman, kulüp başkanı ve başkan yardımcısı. Komite başkanı kararı görür, gerekçeyi görmez.
create or replace function public._notify_decision(p_club bigint, p_by uuid, p_title text, p_text text, p_approved boolean, p_note text, p_link text, p_sender text)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, title, body, link, sender)
  select distinct on (x.u) x.u, p_title,
    p_text || case when p_note is null or (p_approved and not x.may_read) then '.'
                   when not x.may_read then '. Gerekçeyi kulüp başkanı ve yardımcısı görebilir.'
                   when p_approved then '. Not: ' || p_note else ': ' || p_note end, p_link, p_sender
  from (
    select user_id as u, true as may_read from public.club_members
      where club_id = p_club and status = 'ACTIVE' and role in ('president','vice_president')
    union all
    select p_by, exists (select 1 from public.profiles where id = p_by and global_role::text in ('sks_admin','super_admin'))
              or exists (select 1 from public.clubs where id = p_club and advisor_id = p_by)
  ) x
  where x.u is not null and x.u is distinct from (select auth.uid())
  order by x.u, x.may_read desc;
$$;

-- Yönergedeki "iş günü" süreleri: hafta sonları sayılmaz (resmî tatiller hesaba katılmaz)
create or replace function public._add_workdays(p_from date, p_days integer)
returns date language sql immutable set search_path = '' as $$
  select max(d)::date from (
    select d from generate_series(p_from + 1, p_from + p_days * 2 + 7, interval '1 day') d
    where extract(isodow from d) < 6 order by d limit p_days) w;
$$;

create or replace function public._slug(p_name text)
returns text language sql immutable set search_path = '' as $$
  select trim(both '-' from regexp_replace(
    lower(translate(p_name, 'ÇĞİIÖŞÜçğıöşü', 'cgiiosucgiosu')), '[^a-z0-9]+', '-', 'g'));
$$;

-- Aramada büyük/küçük harf ve Türkçe karakter farkı gözetilmez
create or replace function public._fold(p_text text)
returns text language sql immutable set search_path = '' as $$
  select public._slug(translate(p_text, 'âîûÂÎÛəƏ', 'aiuaiuee'));
$$;

-- Portal yapıştırılan bağlantıyı tek biçime çevirip gönderir; burada yalnızca o biçim kabul edilir
create or replace function public._check_videos(p_youtube text, p_instagram text)
returns void language plpgsql immutable set search_path = '' as $$
begin
  if p_youtube <> '' and p_youtube !~ '^https://www\.youtube\.com/(watch\?v=|shorts/)[A-Za-z0-9_-]{11}$' then
    raise exception 'YouTube alanına bir video veya Shorts bağlantısı yapıştırın.';
  end if;
  if p_instagram <> '' and p_instagram !~ '^https://www\.instagram\.com/(p|reel|tv|share|share/p|share/reel)/[A-Za-z0-9_-]{8,64}/$' then
    raise exception 'Instagram alanına bir gönderi veya Reels bağlantısı yapıştırın; profil ve hikâye bağlantısı olmaz.';
  end if;
end;
$$;

-- =====================================================================
-- 3. KAYIT TETİKLEYİCİSİ (FG-01 / TR-01)
-- Kurumsal olmayan e-posta veritabanı seviyesinde reddedilir; profil,
-- e-posta onayı beklense bile kayıt bilgileriyle birlikte oluşur.
-- =====================================================================
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_local text := split_part(new.email, '@', 1);
  v_no text;
  v_student boolean := split_part(new.email, '@', 1) ~ '^[0-9]{9}$' or new.email ~* '@ogrenci\.';
  a private.new_accounts;
begin
  if new.email !~* '^[^@\s]+@(ogrenci\.)?kocaelisaglik\.edu\.tr$' then
    raise exception 'Yalnızca @kocaelisaglik.edu.tr ve @ogrenci.kocaelisaglik.edu.tr e-postaları kabul edilir.';
  end if;
  -- Süper adminin açtığı hesap: ad ve rol hazırlanan satırdan alınır, öğrenci bilgileri istenmez
  delete from private.new_accounts where email = lower(new.email) and ticket::text = m->>'ticket' and created_at > now() - interval '10 minutes'
    returning * into a;
  if a.email is not null then
    insert into public.profiles (id, email, full_name, student_no, global_role)
    values (new.id, a.email, a.full_name, case when v_local ~ '^[0-9]{9}$' then v_local end, a.role::public.global_role);
    insert into public.audit_log (actor_id, actor_name, action, target_type, target_id, detail)
    values (a.created_by, (select full_name from public.profiles where id = a.created_by), 'account_create:' || a.role, 'profile', new.id::text, a.full_name || ' · ' || a.email);
    return new;
  end if;
  -- Numaralı e-postada öğrenci no e-postadan alınır; başkasının numarası yazılamaz
  v_no := case when v_local ~ '^[0-9]{9}$' then v_local else nullif(trim(m->>'student_no'), '') end;
  -- FG-01: öğrenci kaydında bütün alanlar veritabanında da zorunludur
  if v_student and (v_no is null or coalesce(trim(m->>'full_name'), '') = '' or coalesce(trim(m->>'faculty'), '') = ''
     or coalesce(trim(m->>'department'), '') = '' or coalesce(trim(m->>'class_level'), '') = '') then
    raise exception 'Öğrenci kaydında ad soyad, öğrenci no, fakülte, bölüm ve sınıf zorunludur.';
  end if;
  insert into public.profiles (id, email, full_name, student_no, faculty, department, class_level)
  values (new.id, lower(new.email), coalesce(nullif(trim(m->>'full_name'), ''), v_local), v_no,
          m->>'faculty', m->>'department', m->>'class_level')
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Bekleyen kadro atamaları: yalnızca numarası e-postasıyla doğrulanan öğrenciye bağlanır
create or replace function public._claim_invites()
returns trigger language plpgsql security definer set search_path = '' as $$
declare i public.club_invites; v_role text;
begin
  if new.student_no is null or split_part(new.email, '@', 1) <> new.student_no then return new; end if;
  for i in select * from public.club_invites where student_no = new.student_no loop
    v_role := i.role;
    if v_role = 'president' and exists (select 1 from public.club_members where club_id = i.club_id and role = 'president' and status = 'ACTIVE') then
      v_role := 'member';
    end if;
    if v_role = 'committee_head' and exists (select 1 from public.committees where id = i.committee_id and head_id is not null) then
      v_role := 'committee_member';
    end if;
    insert into public.club_members (club_id, user_id, role, committee_id, status)
    values (i.club_id, new.id, v_role, i.committee_id, 'ACTIVE') on conflict (club_id, user_id) do nothing;
    if v_role = 'president' then
      update public.clubs set president_id = new.id, founder_id = coalesce(founder_id, new.id) where id = i.club_id;
    elsif v_role = 'committee_head' then
      update public.committees set head_id = new.id where id = i.committee_id;
    end if;
    insert into public.notifications (user_id, title, body, link)
    select new.id, 'Kulüp göreviniz tanımlandı', name, case v_role when 'member' then '/clubs/' else '/panel?k=' end || id from public.clubs where id = i.club_id;
    delete from public.club_invites where id = i.id;
  end loop;
  return new;
end;
$$;
drop trigger if exists profiles_claim_invites on public.profiles;
create trigger profiles_claim_invites after insert on public.profiles
  for each row execute function public._claim_invites();

-- FG-02: rol JWT'ye (app_metadata.global_role) yazılır; arayüz yönlendirmesi buradan okur.
-- Yetki denetimi yine güncel tablodan yapılır; eski bir JWT kimseye yetki kazandırmaz.
create or replace function public._sync_role_claim()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('global_role', new.global_role)
    where id = new.id;
  return new;
end;
$$;
drop trigger if exists profiles_sync_role on public.profiles;
create trigger profiles_sync_role after insert or update of global_role on public.profiles
  for each row execute function public._sync_role_claim();
update auth.users u set raw_app_meta_data = coalesce(u.raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('global_role', p.global_role)
  from public.profiles p where p.id = u.id and u.raw_app_meta_data->>'global_role' is distinct from p.global_role::text;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Şema kurulmadan önce açılmış kurumsal hesaplara profil oluştur
insert into public.profiles (id, email, full_name, student_no)
select u.id, lower(u.email),
       coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'), ''), split_part(u.email, '@', 1)),
       case when split_part(u.email, '@', 1) ~ '^[0-9]{9}$' then split_part(u.email, '@', 1) end
from auth.users u
where u.email ~* '^[^@\s]+@(ogrenci\.)?kocaelisaglik\.edu\.tr$'
on conflict do nothing;

-- =====================================================================
-- 4. GÖRÜNÜMLER (sahip yetkisiyle çalışır; yalnızca güvenli sütunlar)
-- =====================================================================
drop view if exists public.public_profiles;
create view public.public_profiles as
  select p.id,
    case when (select auth.uid()) is not null or p.global_role <> 'student'
           or exists (select 1 from public.clubs c where p.id in (c.president_id, c.secretary_id))
         then p.full_name
         -- misafire öğrenci adı kısaltılır: "Elif Ş."
         else split_part(p.full_name, ' ', 1) ||
              case when position(' ' in p.full_name) > 0
                   then ' ' || left(regexp_replace(p.full_name, '^.*\s', ''), 1) || '.' else '' end
    end as full_name,
    p.avatar_color,
    -- hangi hesabın süper admin olduğu herkese açık listede görünmez
    case when p.global_role::text = 'super_admin' then 'sks_admin'::public.global_role else p.global_role end as global_role
  from public.profiles p;

drop view if exists public.event_stats;
create view public.event_stats as
  select e.id as event_id,
    count(*) filter (where r.status = 'CONFIRMED')                        as confirmed_count,
    count(*) filter (where r.status = 'WAITLIST')                         as waitlist_count,
    count(*) filter (where r.status = 'CONFIRMED' and r.outbound_service) as out_service_count,
    count(*) filter (where r.status = 'CONFIRMED' and r.return_service)   as return_service_count,
    count(*) filter (where r.attended)                                    as attended_count
  from public.events e left join public.event_registrations r on r.event_id = e.id
  where e.status = 'APPROVED'
  group by e.id;

-- Saatlik doluluk matrisi: yalnızca modülü kullanabilen roller görür (kişisel veri yok)
drop view if exists public.reservation_board;
create view public.reservation_board as
  select r.id, r.venue_id, c.name as club_name, r.start_time, r.end_time, r.status, r.club_id,
    case when r.status = 'APPROVED' then coalesce(r.purpose, (select e.title from public.events e where e.id = r.event_id and e.status = 'APPROVED')) end as title
  from public.reservations r join public.clubs c on c.id = r.club_id
  where r.status <> 'REJECTED' and r.venue_id is not null and (select public.can_use_reservations());

-- =====================================================================
-- 5. İŞ AKIŞI RPC FONKSİYONLARI
-- Önceki sürümden kalan imzalar temizlenir, sonra yeniden oluşturulur.
-- =====================================================================
do $$ declare r record; begin
  for r in select p.oid::regprocedure::text as sig from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in (
      'resolve_login_email','my_global_role','create_my_profile','apply_club','create_event',
      'save_club_application','save_event','advisor_review_club','sks_review_club','advisor_review_event',
      'sks_review_event','rsvp_event','cancel_rsvp','start_attendance','verify_attendance','submit_feedback',
      'post_club_comment','hide_club_comment','post_announcement','add_club_member','remove_member',
      'transfer_presidency','request_reservation','sks_review_reservation','set_equipment_custody',
      'apply_membership','review_membership','leave_club','save_committee','delete_committee','update_club',
      'sks_create_club','sks_set_club_status','sks_set_role','club_roster','event_roster','save_task',
      'set_task_status','submit_task','send_sks_message','reply_sks_message','advisor_notify',
      'mark_notifications_read','mark_notification_read','cancel_event_request','set_event_gallery','hide_feedback',
      'cancel_invite','delete_task','save_venue','save_equipment','equipment_availability','close_my_account',
      'save_push_subscription','delete_push_subscription','send_test_notification','take_push_queue','drop_push_endpoint',
      'mark_sks_message_read','tick','save_event_report','review_event_report','event_certificate','verify_certificate',
      'cancel_approved_event','sks_set_officers','save_meeting','delete_meeting','sks_users','sks_set_account',
      'super_prepare_account','super_save_user','super_password_reset','super_delete_user','super_save_club','super_save_event',
      'super_save_announcement','super_set_video','super_delete','super_certificates','super_set_attendance','super_save_site')
  loop execute 'drop function ' || r.sig; end loop;
end $$;
drop table if exists public.attendance_tokens; -- imzalı (durumsuz) token modeline geçildi

-- --- Profil ---
create function public.create_my_profile(
  p_full_name text, p_student_no text, p_faculty text, p_department text, p_class_level text
) returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_email text; v_local text;
begin
  if v_uid is null then raise exception 'Oturum gerekli.'; end if;
  if coalesce(trim(p_full_name), '') = '' then raise exception 'Ad soyad zorunludur.'; end if;
  select lower(email) into v_email from auth.users where id = v_uid;
  v_local := split_part(v_email, '@', 1);
  if (v_local ~ '^[0-9]{9}$' or v_email like '%@ogrenci.%')
     and (coalesce(trim(p_faculty), '') = '' or coalesce(trim(p_department), '') = '' or coalesce(trim(p_class_level), '') = '') then
    raise exception 'Fakülte, bölüm ve sınıf zorunludur.';
  end if;
  insert into public.profiles (id, email, full_name, student_no, faculty, department, class_level)
  values (v_uid, v_email, trim(p_full_name),
          case when v_local ~ '^[0-9]{9}$' then v_local else nullif(trim(p_student_no), '') end,
          p_faculty, p_department, p_class_level)
  on conflict (id) do update set
    full_name = excluded.full_name,
    student_no = coalesce(public.profiles.student_no, excluded.student_no), -- bir kez yazılır
    faculty = excluded.faculty, department = excluded.department, class_level = excluded.class_level;
end;
$$;

create function public.mark_notifications_read()
returns void language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now() where user_id = (select auth.uid()) and read_at is null;
$$;

create function public.mark_notification_read(p_id bigint)
returns void language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now() where id = p_id and user_id = (select auth.uid()) and read_at is null;
$$;

-- --- Tarayıcı bildirimleri ---
create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'Oturum gerekli.'; end if;
  if p_endpoint !~ '^https://' or length(p_endpoint) > 1000 then raise exception 'Geçersiz abonelik.'; end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values ((select auth.uid()), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end;
$$;

create function public.delete_push_subscription(p_endpoint text)
returns void language sql security definer set search_path = '' as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = (select auth.uid());
$$;

create function public.send_test_notification()
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, title, body)
  select (select auth.uid()), 'Deneme bildirimi', 'Bu cihazda tarayıcı bildirimleri çalışıyor.' where (select auth.uid()) is not null;
$$;

-- Kuyruğu yalnızca sunucudaki PUSH_DISPATCH_SECRET değerini bilen uç okuyabilir
create function public.take_push_queue(p_secret text)
returns table (title text, body text, link text, endpoint text, p256dh text, auth text)
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.app_secrets where key = 'push_dispatch' and value = p_secret) then raise exception 'Yetkisiz.'; end if;
  return query
    with q as (update public.notifications n set pushed_at = now()
               where n.pushed_at is null and n.created_at > now() - interval '10 minutes' returning n.user_id, n.title, n.body, n.link)
    select q.title, q.body, q.link, s.endpoint, s.p256dh, s.auth from q join public.push_subscriptions s on s.user_id = q.user_id
      join public.profiles p on p.id = q.user_id and p.closed_at is null;
end;
$$;

create function public.drop_push_endpoint(p_secret text, p_endpoint text)
returns void language sql security definer set search_path = '' as $$
  delete from public.push_subscriptions where endpoint = p_endpoint
    and exists (select 1 from private.app_secrets where key = 'push_dispatch' and value = p_secret);
$$;

-- --- Kulüp kuruluş başvurusu ve revizyon sonrası yeniden gönderim (FG-03/04) ---
create function public.save_club_application(p_id bigint, p jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid()); v_id bigint := p_id; v_adv public.profiles;
  v_members text[]; v_slug text; v_bad text;
begin
  if v_uid is null then raise exception 'Oturum gerekli.'; end if;
  if length(trim(coalesce(p->>'name', ''))) < 3 then raise exception 'Kulüp adı en az 3 karakter olmalıdır.'; end if;
  if coalesce(p->>'document_url', '') not like v_uid::text || '/%' then
    raise exception 'Tüzük belgesi (PDF) yüklenmelidir.';
  end if;
  select * into v_adv from public.profiles
    where id = (p->>'advisor_id')::uuid and global_role = 'academic_advisor';
  if v_adv.id is null then raise exception 'Geçerli bir akademik danışman seçin.'; end if;
  select coalesce(array_agg(x), '{}') into v_members
    from jsonb_array_elements_text(coalesce(p->'founding_members', '[]')) x;
  select x into v_bad from unnest(v_members) x where x !~ '^[0-9]{9}$' limit 1;
  if v_bad is not null then raise exception 'Geçersiz kurucu öğrenci numarası: %', v_bad; end if;

  if v_id is null then
    if (select count(*) from public.clubs where founder_id = v_uid and status in ('PENDING_ADVISOR','PENDING_SKS','REVISION')) >= 3 then
      raise exception 'Sonuçlanmamış en fazla 3 kuruluş başvurunuz olabilir.';
    end if;
    v_slug := public._slug(p->>'name');
    if exists (select 1 from public.clubs where slug = v_slug) then
      raise exception 'Bu adla bir kulüp veya başvuru zaten var.';
    end if;
    insert into public.clubs (name, slug, category, faculty, description, vision, founder_id, advisor_id,
      advisor_name, document_url, founding_members, status)
    values (trim(p->>'name'), v_slug, coalesce(nullif(p->>'category', ''), 'Genel'), p->>'faculty',
      p->>'description', p->>'vision', v_uid, v_adv.id, v_adv.full_name, p->>'document_url', v_members, 'PENDING_ADVISOR')
    returning id into v_id;
  else
    update public.clubs set name = trim(p->>'name'), category = coalesce(nullif(p->>'category', ''), 'Genel'),
      faculty = p->>'faculty', description = p->>'description', vision = p->>'vision', advisor_id = v_adv.id,
      advisor_name = v_adv.full_name, document_url = p->>'document_url', founding_members = v_members,
      status = 'PENDING_ADVISOR'
    where id = v_id and founder_id = v_uid and status = 'REVISION';
    if not found then raise exception 'Yalnızca revizyon istenen kendi başvurunuzu güncelleyebilirsiniz.'; end if;
  end if;
  perform public._notify(v_adv.id, 'Yeni kulüp başvurusu', trim(p->>'name') || ' başvurusu ön onayınızı bekliyor.', '/advisor');
  perform public._log('club_apply', 'club', v_id::text, p->>'name');
  return v_id;
end;
$$;

create function public.advisor_review_club(p_club_id bigint, p_decision text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.clubs;
begin
  if not public.is_advisor_of(p_club_id) then raise exception 'Yalnızca kulübün akademik danışmanı.'; end if;
  if p_decision not in ('approve','reject','revise') then raise exception 'Geçersiz karar.'; end if;
  if p_decision <> 'approve' and coalesce(trim(p_note), '') = '' then raise exception 'Gerekçe zorunludur.'; end if;
  update public.clubs set review_note = nullif(trim(p_note), ''),
    status = case p_decision when 'approve' then 'PENDING_SKS' when 'reject' then 'REJECTED' else 'REVISION' end
  where id = p_club_id and status = 'PENDING_ADVISOR' returning * into v;
  if v.id is null then raise exception 'Başvuru danışman onayı aşamasında değil.'; end if;
  perform public._notify(v.founder_id, 'Kulüp başvurunuz: danışman değerlendirmesi',
    v.name || case p_decision when 'approve' then ' SKS onayına iletildi.' when 'reject' then ' reddedildi: ' || p_note
              else ' için revizyon istendi: ' || p_note end, '/clubs');
  if p_decision = 'approve' then perform public._notify_sks('Kulüp başvurusu SKS onayında', v.name, '/admin?t=requests'); end if;
  perform public._log('advisor_review_club:' || p_decision, 'club', p_club_id::text, p_note);
end;
$$;

create function public.sks_review_club(p_club_id bigint, p_decision text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.clubs;
begin
  if not public.is_sks() then raise exception 'Yalnızca SKS yetkilisi.'; end if;
  if p_decision not in ('approve','reject','revise') then raise exception 'Geçersiz karar.'; end if;
  if p_decision <> 'approve' and coalesce(trim(p_note), '') = '' then raise exception 'Gerekçe zorunludur.'; end if;
  update public.clubs set review_note = case when p_decision <> 'approve' then trim(p_note) end, -- aktif kulübün satırı herkese açık
    status = case p_decision when 'approve' then 'ACTIVE' when 'reject' then 'REJECTED' else 'REVISION' end,
    president_id = case when p_decision = 'approve' then founder_id else president_id end,
    founded_on = case when p_decision = 'approve' then coalesce(founded_on, current_date) else founded_on end
  where id = p_club_id and status = 'PENDING_SKS' returning * into v;
  if v.id is null then raise exception 'Başvuru SKS onayı aşamasında değil.'; end if;

  if p_decision = 'approve' then
    insert into public.club_members (club_id, user_id, role, status)
    values (v.id, v.founder_id, 'president', 'ACTIVE')
    on conflict (club_id, user_id) do update set role = 'president', status = 'ACTIVE';
    -- Kurucu yönetim listesi: ilk kişi başkan yardımcısı, diğerleri komite üyesi
    insert into public.club_members (club_id, user_id, role, status)
    select v.id, p.id, case when n.ord = 1 then 'vice_president' else 'committee_member' end, 'ACTIVE'
    from unnest(v.founding_members) with ordinality n(no, ord)
    join public.profiles p on p.student_no = n.no and p.id <> v.founder_id
    on conflict (club_id, user_id) do nothing;
    -- Portala kayıtlı olmayan kurucular atlanmaz, kayıt olunca bağlanır
    insert into public.club_invites (club_id, student_no, role)
    select v.id, n.no, case when n.ord = 1 then 'vice_president' else 'committee_member' end
    from unnest(v.founding_members) with ordinality n(no, ord)
    where not exists (select 1 from public.profiles p where p.student_no = n.no)
    on conflict (club_id, student_no) do nothing;
    insert into public.committees (club_id, name, description) values
      (v.id, 'Yazılım & Ar-Ge Komitesi',        'Teknik geliştirme ve proje üretimi'),
      (v.id, 'Organizasyon & Lojistik Komitesi', 'Etkinlik planlama, servis ve mekân lojistiği'),
      (v.id, 'Sponsorluk & İletişim Komitesi',   'Sponsorluk, tanıtım ve sosyal medya')
    on conflict (club_id, name) do nothing;
    update public.clubs set founding_members = '{}' where id = v.id; -- numaralar herkese açık satırda kalmasın
  end if;
  perform public._notify(v.founder_id, 'Kulüp başvurunuz: SKS kararı',
    v.name || case p_decision when 'approve' then ' aktifleştirildi. Artık kulüp başkanısınız.' || coalesce(' Not: ' || nullif(trim(p_note), ''), '')
              when 'reject' then ' reddedildi: ' || p_note else ' için revizyon istendi: ' || p_note end,
    case p_decision when 'approve' then '/panel?k=' || v.id else '/clubs' end, 'SKS Daire Başkanlığı');
  perform public._log('sks_review_club:' || p_decision, 'club', p_club_id::text, p_note);
end;
$$;

-- --- SKS: doğrudan kulüp açma, aktif/pasif, kurumsal rol atama ---
create function public.sks_create_club(p jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_id bigint; v_adv public.profiles; v_pres uuid; v_slug text := public._slug(p->>'name');
begin
  if not public.is_sks() then raise exception 'Yalnızca SKS yetkilisi.'; end if;
  if length(trim(coalesce(p->>'name', ''))) < 3 then raise exception 'Kulüp adı en az 3 karakter olmalıdır.'; end if;
  if exists (select 1 from public.clubs where slug = v_slug) then raise exception 'Bu adla bir kulüp zaten var.'; end if;
  select * into v_adv from public.profiles where id = (p->>'advisor_id')::uuid and global_role = 'academic_advisor';
  if v_adv.id is null then raise exception 'Geçerli bir akademik danışman seçin.'; end if;
  select id into v_pres from public.profiles where student_no = p->>'president_no';
  if v_pres is null and coalesce(p->>'president_no', '') !~ '^[0-9]{9}$' then raise exception 'Başkanın öğrenci numarası 9 haneli olmalıdır.'; end if;
  insert into public.clubs (name, slug, category, faculty, description, founder_id, president_id, advisor_id,
    advisor_name, founded_on, status)
  values (trim(p->>'name'), v_slug, coalesce(nullif(p->>'category', ''), 'Genel'), p->>'faculty', p->>'description',
    v_pres, v_pres, v_adv.id, v_adv.full_name, coalesce(nullif(p->>'founded_on', '')::date, current_date),
    case when p->>'status' = 'CLOSED' then 'CLOSED' else 'ACTIVE' end)
  returning id into v_id;
  if v_pres is null then -- kayıt olunca başkan olur
    insert into public.club_invites (club_id, student_no, full_name, department, role)
    values (v_id, p->>'president_no', nullif(trim(p->>'president_name'), ''), nullif(trim(p->>'president_department'), ''), 'president');
  else
    insert into public.club_members (club_id, user_id, role) values (v_id, v_pres, 'president');
  end if;
  perform public._notify(v_pres, 'Kulüp başkanlığına atandınız', trim(p->>'name'), '/panel?k=' || v_id, 'SKS Daire Başkanlığı');
  perform public._log('sks_create_club', 'club', v_id::text, p->>'name');
  return v_id;
end;
$$;

create function public.sks_set_club_status(p_club_id bigint, p_active boolean, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_sks() then raise exception 'Yalnızca SKS yetkilisi.'; end if;
  update public.clubs set status = case when p_active then 'ACTIVE' else 'CLOSED' end, review_note = case when not p_active then nullif(trim(p_note), '') end
    where id = p_club_id and status = case when p_active then 'CLOSED' else 'ACTIVE' end;
  if not found then raise exception 'Kulüp durumu değiştirilemedi.'; end if;
  perform public._notify_club(p_club_id, array['president','vice_president'],
    case when p_active then 'Kulübünüz yeniden aktif' else 'Kulübünüz pasife alındı' end, p_note, case when p_active then '/panel?k=' || p_club_id else '/clubs' end, 'SKS Daire Başkanlığı');
  perform public._log(case when p_active then 'club_activate' else 'club_close' end, 'club', p_club_id::text, p_note);
end;
$$;

-- Danışman ayrıldığında veya başkan devir yapamadığında (mezuniyet, kayıt dondurma) görevliyi SKS değiştirir
create function public.sks_set_officers(p_club_id bigint, p_advisor uuid, p_president uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.clubs; v_adv public.profiles; v_changed boolean := false;
begin
  if not public.is_sks() then raise exception 'Yalnızca SKS yetkilisi.'; end if;
  select * into c from public.clubs where id = p_club_id and status in ('ACTIVE','CLOSED') for update;
  if c.id is null then raise exception 'Kulüp bulunamadı.'; end if;
  if p_advisor is distinct from c.advisor_id then
    select * into v_adv from public.profiles where id = p_advisor and global_role = 'academic_advisor';
    if v_adv.id is null then raise exception 'Geçerli bir akademik danışman seçin.'; end if;
    update public.clubs set advisor_id = v_adv.id, advisor_name = v_adv.full_name where id = c.id;
    perform public._notify(c.advisor_id, 'Kulüp danışmanlığınız sona erdi', c.name, null, 'SKS Daire Başkanlığı');
    perform public._notify(v_adv.id, 'Kulüp danışmanlığına atandınız', c.name, '/advisor', 'SKS Daire Başkanlığı');
    perform public._log('advisor_change', 'club', c.id::text, coalesce(c.advisor_name, '-') || ' → ' || v_adv.full_name);
    v_changed := true;
  end if;
  if p_president is distinct from c.president_id then
    if not exists (select 1 from public.club_members where club_id = c.id and user_id = p_president and status = 'ACTIVE') then
      raise exception 'Yeni başkan kulübün aktif bir üyesi olmalıdır.';
    end if;
    update public.club_members set role = 'member', committee_id = null where club_id = c.id and role = 'president';
    update public.club_members set role = 'president', committee_id = null where club_id = c.id and user_id = p_president;
    update public.committees set head_id = null where club_id = c.id and head_id = p_president;
    update public.clubs set president_id = p_president where id = c.id;
    perform public._notify(c.president_id, 'Kulüp başkanlığınız sona erdi', c.name, '/clubs/' || c.id, 'SKS Daire Başkanlığı');
    perform public._notify(p_president, 'Kulüp başkanlığına atandınız', c.name, '/panel?k=' || c.id, 'SKS Daire Başkanlığı');
    perform public._log('presidency_change', 'club', c.id::text, (select full_name from public.profiles where id = p_president));
    v_changed := true;
  end if;
  if not v_changed then raise exception 'Görevlilerde değişiklik yok.'; end if;
end;
$$;

create function public.sks_set_role(p_identifier text, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.profiles;
begin
  if not public.is_sks() then raise exception 'Yalnızca SKS yetkilisi.'; end if;
  if p_role not in ('student','academic_advisor','sks_admin','super_admin') then raise exception 'Geçersiz rol.'; end if;
  select * into v from public.profiles where student_no = trim(p_identifier) or lower(email) = lower(trim(p_identifier));
  if v.id is null then raise exception 'Kullanıcı bulunamadı: %', p_identifier; end if;
  if v.id = (select auth.uid()) then raise exception 'Kendi rolünüzü değiştiremezsiniz.'; end if;
  if 'super_admin' in (p_role, v.global_role::text) and not public.is_super() then
    raise exception 'Süper admin hesabını ve rolünü yalnızca süper admin değiştirebilir.';
  end if;
  update public.profiles set global_role = p_role::public.global_role where id = v.id;
  perform public._log('role_set:' || p_role, 'profile', v.id::text, p_identifier);
end;
$$;

-- Kişi arama: ad, öğrenci numarası, e-posta veya bölüm. Sahibinin kapattığı (kişisel bilgisi silinmiş) hesaplar listelenmez.
create function public.sks_users(p_query text, p_filter text, p_limit integer)
returns json language plpgsql stable security definer set search_path = '' as $$
declare v_words text[] := string_to_array(public._fold(split_part(coalesce(p_query, ''), '@', 1)), '-'); v json;
begin
  if not public.is_sks() then raise exception 'Yalnızca SKS yetkilisi.'; end if;
  with found as (
    select p.* from public.profiles p
    where p.email not like 'kapali-%'
      and case p_filter
        when '' then true
        when 'closed' then p.closed_at is not null
        when 'lead' then exists (select 1 from public.club_members m where m.user_id = p.id and m.status = 'ACTIVE' and m.role in ('president','vice_president','committee_head'))
        else p.global_role::text = p_filter end
      and not exists (select 1 from unnest(v_words) w
        where public._fold(concat_ws(' ', p.full_name, p.student_no, split_part(p.email, '@', 1), p.department)) not like '%' || w || '%')
  )
  select json_build_object('total', (select count(*) from found), 'rows', coalesce((select json_agg(x) from (
    select f.id, f.full_name, f.email, f.student_no, f.faculty, f.department, f.class_level, f.global_role, f.avatar_color, f.created_at, f.closed_at, f.closed_reason,
      (select coalesce(json_agg(k), '[]') from (
        select c.id, c.name, m.role from public.club_members m join public.clubs c on c.id = m.club_id where m.user_id = f.id and m.status = 'ACTIVE'
        union all
        select c.id, c.name, 'advisor' from public.clubs c where c.advisor_id = f.id and c.status = 'ACTIVE'
        order by 2) k) as clubs
    from found f order by public._fold(f.full_name), f.id limit least(greatest(p_limit, 1), 500)) x), '[]')) into v;
  return v;
end;
$$;

-- Hesap kapatma geri alınabilir: kişi giriş yapamaz, üyelikleri ve kayıtları olduğu gibi durur
create function public.sks_set_account(p_user uuid, p_open boolean, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.profiles; v_reason text := nullif(trim(p_reason), '');
begin
  if not public.is_sks() then raise exception 'Yalnızca SKS yetkilisi.'; end if;
  select * into v from public.profiles where id = p_user and email not like 'kapali-%' for update;
  if v.id is null then raise exception 'Kullanıcı bulunamadı: %', p_user; end if;
  if v.id = (select auth.uid()) then raise exception 'Kendi hesabınızı buradan kapatamazsınız.'; end if;
  if v.global_role::text = 'super_admin' and not public.is_super() then
    raise exception 'Süper admin hesabını ve rolünü yalnızca süper admin değiştirebilir.';
  end if;
  if coalesce(p_open, v.closed_at is null) = (v.closed_at is null) then raise exception 'Hesap zaten bu durumda.'; end if;
  if not p_open and coalesce(length(v_reason), 0) < 5 then raise exception 'Kapatma nedeni en az 5 karakter olmalıdır.'; end if;
  update public.profiles set closed_at = case when not p_open then now() end, closed_reason = case when not p_open then v_reason end where id = v.id;
  update auth.users set banned_until = case when not p_open then timestamptz '2999-01-01' end where id = v.id;
  if not p_open then delete from auth.sessions where user_id = v.id; end if;
  perform public._log(case when p_open then 'account_open' else 'account_block' end, 'profile', v.id::text, concat_ws(': ', v.full_name, v_reason));
end;
$$;

create function public.update_club(p_club_id bigint, p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare p_logo_url text := nullif(p->>'logo_url', ''); v_mail text := lower(nullif(trim(p->>'contact_email'), ''));
  v_sec uuid := nullif(p->>'secretary_id', '')::uuid; v_soc jsonb;
begin
  if not public.is_club_lead(p_club_id) then raise exception 'Kulüp bilgilerini düzenleme yetkiniz yok.'; end if;
  if p_logo_url is not null and p_logo_url !~ '^(https://|/images/)' then raise exception 'Geçersiz logo adresi.'; end if;
  if v_mail is not null and v_mail !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' then raise exception 'Kulüp e-postası geçersiz.'; end if;
  -- KVKK: kişisel hesap adresi vitrine konamaz, yalnızca kulübün ortak adresi. Kayıtlı adres değişmediyse sorulmaz.
  if v_mail is distinct from (select contact_email from public.clubs where id = p_club_id) and exists (select 1 from public.profiles where email = v_mail) then
    raise exception 'Bu adres bir kişiye ait. Kulübün ortak e-postasını yazın.';
  end if;
  select coalesce(jsonb_object_agg(key, trim(value)), '{}') into v_soc from jsonb_each_text(coalesce(p->'socials', '{}')) where trim(value) <> '';
  if exists (select 1 from jsonb_each_text(v_soc) where key not in ('instagram','x','linkedin','youtube','website') or value !~ '^https://[^\s"<>]+$') then
    raise exception 'Sosyal medya bağlantıları https:// ile başlamalıdır.';
  end if;
  if v_sec is not null and not exists (select 1 from public.club_members where club_id = p_club_id and user_id = v_sec and status = 'ACTIVE') then
    raise exception 'Sekreter kulübün aktif bir üyesi olmalıdır.';
  end if;
  perform public._check_videos(p->>'video_youtube', p->>'video_instagram');
  update public.clubs set description = p->>'description', vision = p->>'vision', logo_url = p_logo_url, contact_email = v_mail,
    socials = v_soc, secretary_id = v_sec, updated_at = now(),
    video_youtube = case when p ? 'video_youtube' then nullif(p->>'video_youtube', '') else video_youtube end, -- alan gönderilmediyse değişmez
    video_instagram = case when p ? 'video_instagram' then nullif(p->>'video_instagram', '') else video_instagram end,
    activity_areas = array(select trim(x) from jsonb_array_elements_text(coalesce(p->'activity_areas', '[]')) x where trim(x) <> '' limit 12)
    where id = p_club_id;
  perform public._log('club_update', 'club', p_club_id::text, null);
end;
$$;

-- --- Etkinlik oluşturma / revizyon sonrası yeniden gönderme (FG-06/07) ---
create function public.save_event(p_id bigint, p_club_id bigint, p jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_id bigint := p_id; v_club public.clubs; v_com bigint := (p->>'committee_id')::bigint;
  v_start timestamptz := (p->>'start')::timestamptz; v_end timestamptz := (p->>'end')::timestamptz;
  v_so int := greatest(coalesce((p->>'sq_out')::int, 0), 0); v_sr int := greatest(coalesce((p->>'sq_ret')::int, 0), 0);
  v_ot timestamptz := (p->>'out_time')::timestamptz; v_rt timestamptz := (p->>'ret_time')::timestamptz;
  v_venue bigint := (p->>'venue_id')::bigint; v_loc text := p->>'location';
  v_day date := ((p->>'start')::timestamptz at time zone 'Europe/Istanbul')::date;
begin
  if not public.can_manage_club(p_club_id) then raise exception 'Bu kulüpte etkinlik açma yetkiniz yok.'; end if;
  select * into v_club from public.clubs where id = p_club_id;
  if v_club.status is distinct from 'ACTIVE' then raise exception 'Yalnızca aktif kulüpler etkinlik açabilir.'; end if;
  if length(trim(coalesce(p->>'title', ''))) < 3 then raise exception 'Etkinlik başlığı en az 3 karakter olmalıdır.'; end if;
  if v_start is null or v_end is null or v_end <= v_start then raise exception 'Bitiş saati başlangıçtan sonra olmalıdır.'; end if;
  if v_start < now() then raise exception 'Geçmiş tarihe etkinlik açılamaz.'; end if;
  if not public.is_sks() and v_day < (now() at time zone 'Europe/Istanbul')::date + 2 then
    raise exception 'Etkinlik talebi en az 2 gün önceden oluşturulmalıdır.';
  end if;
  if exists (select 1 from public.events where club_id = p_club_id and id is distinct from p_id
             and status in ('PENDING_ADVISOR','PENDING_SKS','APPROVED') and (start_time at time zone 'Europe/Istanbul')::date = v_day) then
    raise exception 'Kulübünüzün bu tarihte zaten bir etkinliği var. Aynı güne tek etkinlik açılabilir.';
  end if;
  if v_venue is not null then
    select name into v_loc from public.venues where id = v_venue;
    if v_loc is null then raise exception 'Salon bulunamadı.'; end if;
    if exists (select 1 from public.reservations where venue_id = v_venue and status = 'APPROVED' and (p_id is null or event_id is distinct from p_id)
               and tstzrange(start_time, end_time, '[)') && tstzrange(v_start, v_end, '[)')) then
      raise exception '% seçilen saatte dolu.', v_loc;
    end if;
  end if;
  if coalesce((p->>'quota')::int, 0) < 1 then raise exception 'Kontenjan en az 1 olmalıdır.'; end if;
  if v_com is not null and not exists (select 1 from public.committees where id = v_com and club_id = p_club_id) then
    raise exception 'Komite bu kulübe ait değil.';
  end if;
  if v_so > 0 and (coalesce(p->>'out_point', '') = '' or coalesce(p->>'out_arrival', '') = '' or v_ot is null or v_ot > v_start) then
    raise exception 'Gidiş servisi için kalkış/varış noktası ve etkinlikten önce bir saat girilmelidir.';
  end if;
  if v_sr > 0 and (coalesce(p->>'ret_departure', '') = '' or coalesce(p->>'ret_point', '') = '' or v_rt is null or v_rt < v_end) then
    raise exception 'Dönüş servisi için kalkış/bırakış noktası ve etkinlik bitişinden sonra bir saat girilmelidir.';
  end if;

  if v_id is null then
    insert into public.events (club_id, title, start_time, end_time, created_by)
    values (p_club_id, trim(p->>'title'), v_start, v_end, (select auth.uid())) returning id into v_id;
  elsif not exists (select 1 from public.events where id = v_id and club_id = p_club_id and status = 'DRAFT') then
    raise exception 'Yalnızca revizyon istenen etkinlik güncellenebilir.';
  end if;
  update public.events set title = trim(p->>'title'), description = p->>'description', committee_id = v_com,
    category = coalesce(nullif(p->>'category', ''), 'Etkinlik'), mode = coalesce(nullif(p->>'mode', ''), 'Yüz yüze'),
    start_time = v_start, end_time = v_end, location = v_loc, venue_id = v_venue, quota = (p->>'quota')::int,
    outbound_point   = case when v_so > 0 then p->>'out_point' end,
    outbound_arrival = case when v_so > 0 then p->>'out_arrival' end,
    outbound_time    = case when v_so > 0 then v_ot end,
    return_departure = case when v_sr > 0 then p->>'ret_departure' end,
    return_point     = case when v_sr > 0 then p->>'ret_point' end,
    return_time      = case when v_sr > 0 then v_rt end,
    service_quota_out = v_so, service_quota_return = v_sr, poster_url = nullif(p->>'poster_url', ''),
    status = 'PENDING_ADVISOR'
  where id = v_id;
  perform public._notify(v_club.advisor_id, 'Etkinlik ön onayınızı bekliyor', v_club.name || ' · ' || trim(p->>'title'), '/advisor');
  perform public._log(case when p_id is null then 'event_create' else 'event_resubmit' end, 'event', v_id::text, p->>'title');
  return v_id;
end;
$$;

-- Onaydan önceki talep kulüp tarafından geri çekilebilir; kayıt silinmez
create function public.cancel_event_request(p_event_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.events;
begin
  select * into v from public.events where id = p_event_id for update;
  if v.id is null or not public.can_manage_club(v.club_id) then raise exception 'Bu talebi iptal etme yetkiniz yok.'; end if;
  if v.status not in ('DRAFT','PENDING_ADVISOR','PENDING_SKS') then raise exception 'Yalnızca onay bekleyen talep iptal edilebilir.'; end if;
  update public.events set status = 'CANCELLED' where id = p_event_id;
  update public.reservations set status = 'REJECTED', note = 'Etkinlik talebi iptal edildi' where event_id = p_event_id and status = 'PENDING_SKS';
  perform public._log('event_cancel', 'event', p_event_id::text, v.title);
end;
$$;

-- Yayındaki etkinliğin iptali: salon boşalır, kayıtlı öğrencilere ve kulübe nedeniyle birlikte haber gider; kayıt silinmez
create function public.cancel_approved_event(p_event_id bigint, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.events; v_reason text := trim(coalesce(p_reason, ''));
begin
  if not public.is_sks() then raise exception 'Yalnızca SKS yetkilisi.'; end if;
  if length(v_reason) < 5 then raise exception 'İptal nedeni en az 5 karakter olmalıdır.'; end if;
  update public.events set status = 'CANCELLED' where id = p_event_id and status = 'APPROVED' and end_time > now() returning * into v;
  if v.id is null then raise exception 'Yalnızca yayındaki ve bitmemiş etkinlik iptal edilebilir.'; end if;
  update public.reservations r set status = 'REJECTED', note = 'Etkinlik talebi iptal edildi' where r.event_id = v.id and r.status <> 'REJECTED'
    and not exists (select 1 from public.reservation_equipment q where q.reservation_id = r.id and q.custody_status = 'DELIVERED');
  insert into public.notifications (user_id, title, body, link, sender)
  select distinct u, 'Etkinlik iptal edildi', v.title || ': ' || v_reason, '/events/' || v.id, 'SKS Daire Başkanlığı'
  from (select user_id as u from public.event_registrations where event_id = v.id and status <> 'CANCELLED'
        union select user_id from public.club_members where club_id = v.club_id and status = 'ACTIVE' and role in ('president','vice_president','committee_head')
        union select advisor_id from public.clubs where id = v.club_id) x where u is not null;
  perform public._log('event_cancel_approved', 'event', v.id::text, v.title || ': ' || v_reason);
end;
$$;

-- Fotoğraf ve video. Video bağlantısı verilmezse (null) değişmez, boş metin bağlantıyı kaldırır.
create function public.set_event_gallery(p_event_id bigint, p_urls text[], p_youtube text default null, p_instagram text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.events;
begin
  select * into v from public.events where id = p_event_id;
  if v.id is null or not public.can_manage_club(v.club_id) then raise exception 'Galeri düzenleme yetkiniz yok.'; end if;
  if v.status <> 'APPROVED' then raise exception 'Galeri yalnızca onaylı etkinliğe eklenir.'; end if;
  if coalesce(array_length(p_urls, 1), 0) > 12 then raise exception 'En fazla 12 fotoğraf eklenebilir.'; end if;
  if exists (select 1 from unnest(p_urls) x where x is null or x !~ '^(https://|/images/)') then raise exception 'Geçersiz görsel adresi.'; end if;
  perform public._check_videos(p_youtube, p_instagram);
  update public.events set gallery = coalesce(p_urls, '{}'), video_youtube = nullif(coalesce(p_youtube, video_youtube), ''),
    video_instagram = nullif(coalesce(p_instagram, video_instagram), '') where id = p_event_id returning * into v;
  perform public._log('event_gallery', 'event', p_event_id::text, concat_ws(' · ', v.title, coalesce(array_length(p_urls, 1), 0) || ' foto',
    case when v.video_youtube is not null then 'YouTube' end, case when v.video_instagram is not null then 'Instagram' end));
end;
$$;

-- Kararı kaydeder ve bildirir
create or replace function public._event_decision(v public.events, p_stage text, p_decision text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_note text := nullif(trim(p_note), '');
begin
  insert into public.event_reviews (event_id, stage, decision, note, reviewer_id) values (v.id, p_stage, p_decision, v_note, (select auth.uid()));
  perform public._notify_decision(v.club_id, v.created_by,
    case p_stage when 'sks' then 'Etkinlik: SKS kararı' else 'Etkinlik: danışman değerlendirmesi' end,
    v.title || case p_decision when 'reject' then ' reddedildi' when 'revise' then ' için revizyon istendi'
      else case p_stage when 'sks' then ' yayınlandı' else ' SKS onayına iletildi' end end,
    p_decision = 'approve', v_note, '/panel?k=' || v.club_id || '&t=events', case p_stage when 'sks' then 'SKS Daire Başkanlığı' else 'KOSTÜ Base' end);
  -- Yayına çıkan etkinlik kulübün öbür üyelerine duyurulur
  if p_stage = 'sks' and p_decision = 'approve' then
    insert into public.notifications (user_id, title, body, link)
    select user_id, 'Kulübünüzün yeni etkinliği yayında', v.title, '/events/' || v.id from public.club_members
    where club_id = v.club_id and status = 'ACTIVE' and role not in ('president','vice_president') and user_id is distinct from v.created_by;
  end if;
  perform public._log(p_stage || '_review_event:' || p_decision, 'event', v.id::text, p_note);
end;
$$;

create function public.advisor_review_event(p_event_id bigint, p_decision text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.events;
begin
  select * into v from public.events where id = p_event_id;
  if v.id is null or not public.is_advisor_of(v.club_id) then raise exception 'Yalnızca kulübün akademik danışmanı.'; end if;
  if p_decision not in ('approve','reject','revise') then raise exception 'Geçersiz karar.'; end if;
  if p_decision <> 'approve' and coalesce(trim(p_note), '') = '' then raise exception 'Gerekçe zorunludur.'; end if;
  update public.events set status = case p_decision when 'approve' then 'PENDING_SKS' when 'reject' then 'REJECTED' else 'DRAFT' end
  where id = p_event_id and status = 'PENDING_ADVISOR';
  if not found then raise exception 'Etkinlik danışman onayı aşamasında değil.'; end if;
  perform public._event_decision(v, 'advisor', p_decision, p_note);
  if p_decision = 'approve' then perform public._notify_sks('Etkinlik SKS onayında', v.title, '/admin?t=requests'); end if;
end;
$$;

create function public.sks_review_event(p_event_id bigint, p_decision text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.events;
begin
  if not public.is_sks() then raise exception 'Yalnızca SKS yetkilisi.'; end if;
  if p_decision not in ('approve','reject','revise') then raise exception 'Geçersiz karar.'; end if;
  if p_decision <> 'approve' and coalesce(trim(p_note), '') = '' then raise exception 'Gerekçe zorunludur.'; end if;
  update public.events set approved_at = case when p_decision = 'approve' then now() end,
    status = case p_decision when 'approve' then 'APPROVED' when 'reject' then 'REJECTED' else 'DRAFT' end
  where id = p_event_id and status = 'PENDING_SKS' returning * into v;
  if v.id is null then raise exception 'Etkinlik SKS onayı aşamasında değil.'; end if;
  -- FG-11: salon seçilmiş etkinlik onaylanınca salon da kilitlenir
  if p_decision = 'approve' and v.venue_id is not null and not exists (
    select 1 from public.reservations where event_id = v.id and venue_id = v.venue_id and status <> 'REJECTED') then
    begin
      insert into public.reservations (club_id, event_id, venue_id, requested_by, start_time, end_time, status)
      values (v.club_id, v.id, v.venue_id, v.created_by, v.start_time, v.end_time, 'APPROVED');
    exception when exclusion_violation then
      raise exception 'Salon bu saatte başka bir kulübe ayrılmış. Etkinlik onaylanmadı.';
    end;
  end if;
  perform public._event_decision(v, 'sks', p_decision, p_note);
end;
$$;

-- --- RSVP: çakışma + tek hak + kota + bağımsız servis (FG-05/07/08/09) ---
create function public.rsvp_event(p_event_id bigint, p_out boolean, p_ret boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid()); ev public.events; v_status text; v_prev text; v_clash text;
  v_out boolean := coalesce(p_out, false); v_ret boolean := coalesce(p_ret, false); v_n int; v_no int; v_nr int;
begin
  if v_uid is null then raise exception 'Oturum gerekli.'; end if;
  -- Aynı kullanıcının eşzamanlı kayıtlarını ve etkinlik kotasını sıraya sok
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 0));
  select * into ev from public.events where id = p_event_id and status = 'APPROVED' for update;
  if ev.id is null then raise exception 'Etkinlik bulunamadı veya henüz onaylı değil.'; end if;
  if ev.end_time <= now() then raise exception 'Bu etkinlik tamamlandı; kayıt kapalı.'; end if;

  select status into v_prev from public.event_registrations where event_id = p_event_id and user_id = v_uid;
  if v_prev = 'CANCELLED' then raise exception 'İptal ettiğiniz bu etkinliğe yeniden kayıt olamazsınız (tek hak kuralı).'; end if;
  if v_prev is not null then raise exception 'Bu etkinliğe zaten kayıtlısınız.'; end if;

  select e2.title into v_clash from public.event_registrations er join public.events e2 on e2.id = er.event_id
    where er.user_id = v_uid and er.status in ('CONFIRMED','WAITLIST') and e2.status = 'APPROVED' -- iptal edilen etkinlik çakışma sayılmaz
      and tstzrange(e2.start_time, e2.end_time, '[)') && tstzrange(ev.start_time, ev.end_time, '[)') limit 1;
  if v_clash is not null then
    raise exception 'Zaman çakışması: aynı saatte "%" etkinliğine kaydınız var.', v_clash;
  end if;

  if v_out and ev.service_quota_out = 0 then raise exception 'Bu etkinlikte gidiş servisi yok.'; end if;
  if v_ret and ev.service_quota_return = 0 then raise exception 'Bu etkinlikte dönüş servisi yok.'; end if;

  select count(*), count(*) filter (where outbound_service), count(*) filter (where return_service)
    into v_n, v_no, v_nr from public.event_registrations where event_id = p_event_id and status = 'CONFIRMED';
  v_status := case when v_n >= ev.quota then 'WAITLIST' else 'CONFIRMED' end;
  -- Tek kayıt hakkı olduğundan dolu servis sessizce düşürülmez; seçim öğrenciye bırakılır
  if v_status = 'CONFIRMED' and v_out and v_no >= ev.service_quota_out then
    raise exception 'Gidiş servisi dolu. Gidişi "Kendi imkânım" seçerek kayıt olabilirsiniz.';
  end if;
  if v_status = 'CONFIRMED' and v_ret and v_nr >= ev.service_quota_return then
    raise exception 'Dönüş servisi dolu. Dönüşü "Kendi imkânım" seçerek kayıt olabilirsiniz.';
  end if;

  insert into public.event_registrations (event_id, user_id, outbound_service, return_service, status)
  values (p_event_id, v_uid, v_out, v_ret, v_status);
  return v_status;
end;
$$;

-- --- İptal + yedek listeden otomatik terfi (FG-08/09) ---
-- Yedek listenin ilk sırasındaki kişiyi asil listeye alır; yedekte kimse yoksa false döner
create or replace function public._promote_next(ev public.events)
returns boolean language plpgsql security definer set search_path = '' as $$
declare nx public.event_registrations; v_no int; v_nr int; v_out boolean; v_ret boolean;
begin
  select * into nx from public.event_registrations
    where event_id = ev.id and status = 'WAITLIST' order by id limit 1;
  if nx.id is null then return false; end if;
  select count(*) filter (where outbound_service), count(*) filter (where return_service) into v_no, v_nr
    from public.event_registrations where event_id = ev.id and status = 'CONFIRMED';
  v_out := nx.outbound_service and v_no < ev.service_quota_out;
  v_ret := nx.return_service and v_nr < ev.service_quota_return;
  update public.event_registrations set status = 'CONFIRMED', outbound_service = v_out, return_service = v_ret
    where id = nx.id;
  perform public._notify(nx.user_id, 'Asil listeye yükseldiniz', ev.title || ' etkinliğinde yeriniz açıldı.' ||
    case when nx.outbound_service and not v_out then ' Gidiş servisi dolu olduğu için kendi imkânınızla gelmelisiniz.' else '' end ||
    case when nx.return_service and not v_ret then ' Dönüş servisi dolu olduğu için kendi imkânınızla dönmelisiniz.' else '' end, '/events/' || ev.id);
  perform public._log('waitlist_promote', 'event', ev.id::text, null);
  return true;
end;
$$;

create or replace function public._cancel_registration(p_event_id bigint, v_uid uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare ev public.events; me public.event_registrations;
begin
  select * into ev from public.events where id = p_event_id for update;
  select * into me from public.event_registrations where event_id = p_event_id and user_id = v_uid;
  if me.id is null then raise exception 'Kayıt bulunamadı.'; end if;
  if me.status = 'CANCELLED' then raise exception 'Kayıt zaten iptal edilmiş.'; end if;
  if me.attended or ev.start_time <= now() then raise exception 'Başlamış etkinliğin kaydı iptal edilemez.'; end if;
  update public.event_registrations set status = 'CANCELLED' where id = me.id;

  if me.status = 'CONFIRMED' then perform public._promote_next(ev); end if;
  perform public._log('rsvp_cancel', 'event', p_event_id::text, null);
end;
$$;

create function public.cancel_rsvp(p_event_id bigint)
returns void language sql security definer set search_path = '' as $$
  select public._cancel_registration(p_event_id, (select auth.uid()));
$$;

-- --- Hesap kapatma (FG-15 / KVKK): kimlik bilgisi silinir, katılım sayıları korunur ---
create function public.close_my_account(p_confirm text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); p public.profiles; r record;
begin
  select * into p from public.profiles where id = v_uid;
  if p.id is null then raise exception 'Oturum gerekli.'; end if;
  if lower(trim(p_confirm)) is distinct from p.email then raise exception 'Onay için kendi e-posta adresinizi yazın.'; end if;
  if exists (select 1 from public.club_members where user_id = v_uid and role = 'president' and status = 'ACTIVE') then
    raise exception 'Kulüp başkanı hesabını kapatamaz; önce başkanlığı devretmelidir (FG-15).';
  end if;
  if p.global_role <> 'student' then raise exception 'Kurumsal rolü olan hesap kapatılamaz; önce SKS rolünüzü kaldırmalıdır.'; end if;
  for r in select er.event_id from public.event_registrations er join public.events e on e.id = er.event_id
           where er.user_id = v_uid and er.status in ('CONFIRMED','WAITLIST') and e.start_time > now() loop
    perform public._cancel_registration(r.event_id, v_uid);
  end loop;
  update public.club_members set status = 'REMOVED', role = 'member', committee_id = null, removal_reason = 'Hesap kapatıldı'
    where user_id = v_uid and status <> 'REMOVED';
  update public.committees set head_id = null where head_id = v_uid;
  update public.clubs set secretary_id = null where secretary_id = v_uid;
  update public.tasks set assignee_id = null where assignee_id = v_uid and status <> 'DONE';
  delete from public.notifications where user_id = v_uid;
  delete from public.push_subscriptions where user_id = v_uid;
  update public.audit_log set actor_name = 'Kapatılmış hesap' where actor_id = v_uid;
  update public.profiles set full_name = 'Kapatılmış hesap', email = 'kapali-' || v_uid || '@kocaelisaglik.edu.tr',
    student_no = null, faculty = null, department = null, class_level = null, closed_at = now() where id = v_uid;
  delete from auth.identities where user_id = v_uid;
  delete from auth.sessions where user_id = v_uid;
  update auth.users set email = 'kapali-' || v_uid || '@kocaelisaglik.edu.tr', encrypted_password = '', raw_user_meta_data = '{}',
    banned_until = '2999-01-01' where id = v_uid;
  perform public._log('account_close', 'profile', v_uid::text, null);
end;
$$;

-- --- 20 saniyelik HMAC imzalı dinamik QR yoklama (FG-10) ---
-- Token: KB.<etkinlik>.<son geçerlilik epoch>.<HMAC-SHA256>
create or replace function public._qr_sign(p_payload text)
returns text language sql stable security definer set search_path = extensions, public as $$
  select encode(hmac(p_payload, (select value from private.app_secrets where key = 'qr_hmac'), 'sha256'), 'hex');
$$;

create function public.start_attendance(p_event_id bigint)
returns json language plpgsql security definer set search_path = '' as $$
declare ev public.events; v_payload text;
begin
  select * into ev from public.events where id = p_event_id;
  if ev.id is null or not public.can_manage_club(ev.club_id) then raise exception 'Yoklama başlatma yetkiniz yok.'; end if;
  if ev.status <> 'APPROVED' then raise exception 'Etkinlik onaylı değil.'; end if;
  if now() < ev.start_time - interval '30 minutes' or now() > ev.end_time + interval '30 minutes' then
    raise exception 'Yoklama yalnızca etkinlik sırasında (30 dk öncesi/sonrası dahil) başlatılabilir.';
  end if;
  v_payload := 'KB.' || p_event_id || '.' || ceil(extract(epoch from now()) + 20)::bigint;
  return json_build_object('token', v_payload || '.' || public._qr_sign(v_payload), 'ttl', 20);
end;
$$;

-- Etkinlik QR'dan okunur; tüm kampüste tek tarayıcı yeterlidir
create function public.verify_attendance(p_token text)
returns json language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); t text[]; v_event bigint; v_reg public.event_registrations; v_title text;
begin
  if v_uid is null then raise exception 'Oturum gerekli.'; end if;
  t := regexp_match(trim(p_token), '^KB\.([0-9]{1,15})\.([0-9]{10})\.([0-9a-f]{64})$');
  if t is null or t[3] <> public._qr_sign('KB.' || t[1] || '.' || t[2]) then
    raise exception 'Geçersiz QR kod: imza doğrulanamadı.' using errcode = 'P0401';
  end if;
  if extract(epoch from now()) > t[2]::bigint then
    raise exception 'QR kodun süresi doldu. Lütfen ekrandaki güncel kodu okutun.' using errcode = 'P0410';
  end if;
  v_event := t[1]::bigint;
  select title into v_title from public.events where id = v_event;
  select * into v_reg from public.event_registrations where event_id = v_event and user_id = v_uid for update;
  if v_reg.id is null or v_reg.status = 'CANCELLED' then raise exception 'Bu etkinliğe onaylı kaydınız yok.'; end if;
  if v_reg.status = 'WAITLIST' then raise exception 'Yedek listedesiniz; yoklama veremezsiniz.'; end if;
  if v_reg.attended then raise exception 'Yoklamanız zaten alınmış.'; end if;
  update public.event_registrations set attended = true, attended_at = now() where id = v_reg.id;
  return json_build_object('event_id', v_event, 'title', v_title);
end;
$$;

-- --- Doğrulanmış katılımcı değerlendirmesi (FG-13 / TR-02) ---
create function public.submit_feedback(p_event_id bigint, p_rating int, p_comment text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid());
begin
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'Puan 1-5 arasında olmalıdır.'; end if;
  if not exists (select 1 from public.event_registrations
                 where event_id = p_event_id and user_id = v_uid and status = 'CONFIRMED' and attended) then
    raise exception 'Yalnızca yoklaması alınmış katılımcılar değerlendirme yazabilir.';
  end if;
  if not exists (select 1 from public.events where id = p_event_id and end_time <= now()) then
    raise exception 'Değerlendirme etkinlik tamamlandıktan sonra açılır.';
  end if;
  insert into public.event_feedback (event_id, user_id, rating, comment)
  values (p_event_id, v_uid, p_rating, nullif(left(trim(p_comment), 1000), ''))
  on conflict (event_id, user_id) do update set rating = excluded.rating, comment = excluded.comment;
end;
$$;

create function public.post_club_comment(p_club_id bigint, p_content text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'Oturum gerekli.'; end if;
  if coalesce(trim(p_content), '') = '' or length(p_content) > 1000 then raise exception 'Yorum 1-1000 karakter olmalıdır.'; end if;
  if not exists (select 1 from public.clubs where id = p_club_id and status = 'ACTIVE') then raise exception 'Kulüp aktif değil.'; end if;
  if (select count(*) from public.club_comments where user_id = (select auth.uid()) and created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'Çok sık yorum yazdınız. On dakika sonra yeniden deneyin.';
  end if;
  insert into public.club_comments (club_id, user_id, content) values (p_club_id, (select auth.uid()), trim(p_content));
end;
$$;

create function public.hide_club_comment(p_comment_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare v_club bigint;
begin
  select club_id into v_club from public.club_comments where id = p_comment_id;
  if not (public.is_sks() or coalesce(public.my_club_role(v_club) = 'president', false)) then
    raise exception 'Yorum moderasyon yetkisi yok.';
  end if;
  update public.club_comments set hidden = true where id = p_comment_id;
  perform public._log('comment_hide', 'club', v_club::text, p_comment_id::text);
end;
$$;

create function public.hide_feedback(p_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare v_club bigint;
begin
  select e.club_id into v_club from public.event_feedback f join public.events e on e.id = f.event_id where f.id = p_id;
  if v_club is null or not (public.is_sks() or coalesce(public.my_club_role(v_club) = 'president', false)) then
    raise exception 'Değerlendirme moderasyon yetkisi yok.';
  end if;
  update public.event_feedback set hidden = true where id = p_id;
  perform public._log('feedback_hide', 'club', v_club::text, p_id::text);
end;
$$;

create function public.post_announcement(p_title text, p_body text, p_club_id bigint, p_pinned boolean, p_expires date default null, p_image text default null)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_id bigint;
begin
  if p_club_id is null and not public.is_sks() then raise exception 'Genel duyuru için SKS yetkisi gerekir.'; end if;
  if p_club_id is not null and not public.is_club_lead(p_club_id) then raise exception 'Bu kulüp için duyuru yetkisi yok.'; end if;
  if coalesce(trim(p_title), '') = '' then raise exception 'Başlık zorunludur.'; end if;
  if p_expires < current_date then raise exception 'Bitiş tarihi geçmiş olamaz.'; end if;
  if p_image !~ '^(https://|/images/)' then raise exception 'Geçersiz görsel adresi.'; end if;
  insert into public.announcements (club_id, title, body, pinned, created_by, expires_at, image_url)
  values (p_club_id, trim(p_title), p_body, coalesce(p_pinned, false) and public.is_sks(), (select auth.uid()), p_expires, p_image)
  returning id into v_id;
  if p_club_id is not null then
    perform public._notify_club(p_club_id, array['president','vice_president','committee_head','committee_member','member'], 'Yeni kulüp duyurusu', trim(p_title), '/announcements?d=' || v_id);
  end if;
  perform public._log('announcement', 'announcement', v_id::text, p_title);
  return v_id;
end;
$$;

-- --- Üyelik başvurusu, onay, ayrılma ---
create function public.apply_membership(p_club_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_status text;
begin
  if v_uid is null then raise exception 'Oturum gerekli.'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and global_role = 'student') then
    raise exception 'Kulüp üyeliği öğrenciler içindir.';
  end if;
  if not exists (select 1 from public.clubs where id = p_club_id and status = 'ACTIVE') then raise exception 'Kulüp aktif değil.'; end if;
  select status into v_status from public.club_members where club_id = p_club_id and user_id = v_uid;
  if v_status = 'ACTIVE' then raise exception 'Zaten bu kulübün üyesisiniz.'; end if;
  if v_status = 'PENDING' then raise exception 'Başvurunuz zaten onay bekliyor.'; end if;
  if (select count(*) from public.club_members where user_id = v_uid and status = 'PENDING') >= 10 then
    raise exception 'Onay bekleyen 10 başvurunuz var. Sonuçlanmalarını bekleyin.';
  end if;
  insert into public.club_members (club_id, user_id, role, status) values (p_club_id, v_uid, 'member', 'PENDING')
  on conflict (club_id, user_id) do update set role = 'member', committee_id = null, status = 'PENDING', joined_at = now();
  if exists (select 1 from public.club_members where club_id = p_club_id and role = 'president' and status = 'ACTIVE') then
    perform public._notify_club(p_club_id, array['president'], 'Yeni üyelik başvurusu',
      (select full_name from public.profiles where id = v_uid) || ' kulübünüze katılmak istiyor.', '/panel?k=' || p_club_id || '&t=members');
  else -- başkanı atanmamış kulübün başvurusunu SKS sonuçlandırır
    perform public._notify_sks('Yeni üyelik başvurusu', (select full_name from public.profiles where id = v_uid) || ' üyelik başvurusu yaptı: '
      || (select name from public.clubs where id = p_club_id), '/admin?t=clubs&k=' || p_club_id || '&s=members');
  end if;
  perform public._log('member_apply', 'club', p_club_id::text, null);
end;
$$;

create function public.review_membership(p_member_id bigint, p_approve boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.club_members;
begin
  select * into m from public.club_members where id = p_member_id and status = 'PENDING' for update;
  if m.id is null then raise exception 'Bekleyen başvuru bulunamadı.'; end if;
  if not (public.is_sks() or coalesce(public.my_club_role(m.club_id) = 'president', false)) then
    raise exception 'Üye başvurusu onaylama yetkisi yok.';
  end if;
  if p_approve then update public.club_members set status = 'ACTIVE', joined_at = now(), removal_reason = null, removal_detail = null where id = m.id;
  else update public.club_members set status = 'REMOVED', removal_reason = 'Başvuru reddedildi' where id = m.id; end if;
  perform public._notify(m.user_id, case when p_approve then 'Üyeliğiniz onaylandı' else 'Üyelik başvurunuz reddedildi' end,
    (select name from public.clubs where id = m.club_id), '/clubs/' || m.club_id);
  perform public._log(case when p_approve then 'member_approve' else 'member_reject' end, 'club', m.club_id::text, null);
end;
$$;

-- Kulüpten ayrılanın açık görevleri atanmamışa döner, sekreterliği düşer
create or replace function public._release_duties(p_club bigint, p_user uuid)
returns void language sql security definer set search_path = '' as $$
  update public.tasks set assignee_id = null where club_id = p_club and assignee_id = p_user and status in ('TODO','IN_PROGRESS');
  update public.clubs set secretary_id = null where id = p_club and secretary_id = p_user;
$$;

create function public.leave_club(p_club_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid());
begin
  if public.my_club_role(p_club_id) = 'president' then
    raise exception 'Kulüp başkanı ayrılamaz; önce başkanlığı devretmelidir (TR-04).';
  end if;
  update public.club_members set status = 'REMOVED', role = 'member', committee_id = null, removal_reason = 'Kendi isteğiyle ayrıldı'
    where club_id = p_club_id and user_id = v_uid and status in ('ACTIVE','PENDING');
  if not found then raise exception 'Üyelik bulunamadı.'; end if;
  update public.committees set head_id = null where club_id = p_club_id and head_id = v_uid;
  perform public._release_duties(p_club_id, v_uid);
  perform public._log('member_leave', 'club', p_club_id::text, null);
end;
$$;

-- --- Kadro: üye ekleme / rol ve komite atama ---
create function public.add_club_member(p_club_id bigint, p_identifier text, p_role text, p_committee_id bigint, p_name text default null, p_department text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_cur text; v_role text := coalesce(nullif(p_role, ''), 'member'); v_com bigint := p_committee_id;
begin
  if not (public.is_sks() or coalesce(public.my_club_role(p_club_id) = 'president', false)) then
    raise exception 'Kadro yönetimi yalnızca kulüp başkanına aittir.';
  end if;
  if v_role not in ('vice_president','committee_head','committee_member','member') then
    raise exception 'Bu rol atanamaz; başkanlık yalnızca devir ile değişir.';
  end if;
  select id into v_user from public.profiles
    where (student_no = trim(p_identifier) or lower(email) = lower(trim(p_identifier))) and global_role = 'student';
  if v_user is null and trim(p_identifier) !~ '^[0-9]{9}$' then raise exception 'Öğrenci bulunamadı: %', p_identifier; end if;
  select role into v_cur from public.club_members where club_id = p_club_id and user_id = v_user and status = 'ACTIVE';
  if v_cur = 'president' then raise exception 'Başkanın rolü yalnızca başkanlık devri ile değişir.'; end if;
  if v_role in ('member','vice_president') then v_com := null;
  elsif not exists (select 1 from public.committees where id = v_com and club_id = p_club_id) then
    raise exception 'Bu kulübe ait bir komite seçin.';
  end if;
  if v_user is null then -- portala kayıtlı değil: kayıt olunca göreve başlar
    if exists (select 1 from public.profiles where student_no = trim(p_identifier)) then raise exception 'Bu numara bir öğrenci hesabına ait değil.'; end if;
    insert into public.club_invites (club_id, student_no, full_name, department, role, committee_id)
    values (p_club_id, trim(p_identifier), nullif(trim(p_name), ''), nullif(trim(p_department), ''), v_role, v_com)
    on conflict (club_id, student_no) do update set full_name = coalesce(excluded.full_name, public.club_invites.full_name),
      department = coalesce(excluded.department, public.club_invites.department), role = excluded.role, committee_id = excluded.committee_id;
    perform public._log('member_invite:' || v_role, 'club', p_club_id::text, p_identifier);
    return;
  end if;
  update public.committees set head_id = null where club_id = p_club_id and head_id = v_user;
  if v_role = 'committee_head' then
    update public.club_members set role = 'committee_member'
      where club_id = p_club_id and committee_id = v_com and role = 'committee_head' and user_id <> v_user;
    update public.committees set head_id = v_user where id = v_com;
  end if;
  insert into public.club_members (club_id, user_id, role, committee_id, status)
  values (p_club_id, v_user, v_role, v_com, 'ACTIVE')
  on conflict (club_id, user_id) do update set role = excluded.role, committee_id = excluded.committee_id,
    status = 'ACTIVE', removal_reason = null, removal_detail = null;
  perform public._notify(v_user, 'Kulüp göreviniz güncellendi', (select name from public.clubs where id = p_club_id),
    case v_role when 'member' then '/clubs/' else '/panel?k=' end || p_club_id);
  perform public._log('member_set:' || v_role, 'club', p_club_id::text, p_identifier);
end;
$$;

create function public.cancel_invite(p_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare i public.club_invites;
begin
  select * into i from public.club_invites where id = p_id;
  if i.id is null or not (public.is_sks() or coalesce(public.my_club_role(i.club_id) = 'president', false)) then
    raise exception 'Bekleyen atamayı kaldırma yetkiniz yok.';
  end if;
  delete from public.club_invites where id = p_id;
  perform public._log('member_invite_cancel', 'club', i.club_id::text, i.student_no);
end;
$$;

create function public.remove_member(p_member_id bigint, p_reason text, p_detail text)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.club_members; v_name text;
begin
  select * into m from public.club_members where id = p_member_id and status = 'ACTIVE';
  if m.id is null then raise exception 'Üye bulunamadı.'; end if;
  if not (public.is_sks() or coalesce(public.my_club_role(m.club_id) = 'president', false)) then raise exception 'Üye ihraç yetkisi yok.'; end if;
  if m.role = 'president' then raise exception 'Kulüp başkanı ihraç edilemez; önce başkanlık devredilmelidir (FG-15).'; end if;
  if p_reason not in ('Devamsızlık','Tüzük İhlali','Pasif Durum','Diğer') then raise exception 'Geçerli bir gerekçe seçin.'; end if;
  if length(trim(coalesce(p_detail, ''))) < 5 then raise exception 'Detay açıklaması zorunludur (en az 5 karakter).'; end if;
  update public.club_members set status = 'REMOVED', role = 'member', committee_id = null,
    removal_reason = p_reason, removal_detail = trim(p_detail) where id = m.id;
  update public.committees set head_id = null where club_id = m.club_id and head_id = m.user_id;
  perform public._release_duties(m.club_id, m.user_id);
  select full_name into v_name from public.profiles where id = m.user_id;
  perform public._notify(m.user_id, 'Kulüp üyeliğiniz sonlandırıldı',
    (select name from public.clubs where id = m.club_id) || ' · Gerekçe: ' || p_reason, '/clubs/' || m.club_id);
  perform public._log('member_remove:' || p_reason, 'club', m.club_id::text, v_name || ' — ' || trim(p_detail));
end;
$$;

create function public.transfer_presidency(p_club_id bigint, p_new_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.my_club_role(p_club_id) is distinct from 'president' then
    raise exception 'Başkanlığı yalnızca mevcut kulüp başkanı devredebilir.';
  end if;
  if not exists (select 1 from public.club_members where club_id = p_club_id and user_id = p_new_user
                 and status = 'ACTIVE' and role in ('vice_president','committee_head','committee_member')) then
    raise exception 'Yeni başkan yönetim kadrosunun aktif bir üyesi olmalıdır.';
  end if;
  update public.club_members set role = 'vice_president' where club_id = p_club_id and role = 'president';
  update public.club_members set role = 'president', committee_id = null where club_id = p_club_id and user_id = p_new_user;
  update public.committees set head_id = null where club_id = p_club_id and head_id = p_new_user;
  update public.clubs set president_id = p_new_user where id = p_club_id;
  perform public._notify(p_new_user, 'Kulüp başkanlığı size devredildi', (select name from public.clubs where id = p_club_id), '/panel?k=' || p_club_id);
  perform public._log('presidency_transfer', 'club', p_club_id::text, (select full_name from public.profiles where id = p_new_user));
end;
$$;

create function public.save_committee(p_id bigint, p_club_id bigint, p_name text, p_description text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_club_lead(p_club_id) then raise exception 'Komite yönetme yetkiniz yok.'; end if;
  if length(trim(coalesce(p_name, ''))) < 3 then raise exception 'Komite adı en az 3 karakter olmalıdır.'; end if;
  if exists (select 1 from public.committees where club_id = p_club_id and name = trim(p_name) and id is distinct from p_id) then
    raise exception 'Bu adla bir komite zaten var.';
  end if;
  if p_id is null then insert into public.committees (club_id, name, description) values (p_club_id, trim(p_name), p_description);
  else update public.committees set name = trim(p_name), description = p_description where id = p_id and club_id = p_club_id; end if;
  perform public._log('committee_save', 'club', p_club_id::text, p_name);
end;
$$;

create function public.delete_committee(p_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.committees;
begin
  select * into c from public.committees where id = p_id;
  if c.id is null or not public.is_club_lead(c.club_id) then raise exception 'Komite yönetme yetkiniz yok.'; end if;
  if exists (select 1 from public.club_members where committee_id = p_id and status = 'ACTIVE') then
    raise exception 'Komitede aktif üye var; önce üyeleri başka komiteye atayın.';
  end if;
  delete from public.committees where id = p_id;
  perform public._log('committee_delete', 'club', c.club_id::text, c.name);
end;
$$;

-- Kadro listesi: öğrenci no/bölüm içerir, yalnızca kulüp kadrosu/danışman/SKS. E-posta yok.
create function public.club_roster(p_club_id bigint)
returns table (member_id bigint, user_id uuid, full_name text, student_no text, department text, class_level text,
               role text, committee_id bigint, status text, joined_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.is_club_staff(p_club_id) or public.is_advisor_of(p_club_id)) then raise exception 'Üye listesini görme yetkiniz yok.'; end if;
  return query select m.id, m.user_id, p.full_name, p.student_no, p.department, p.class_level, m.role, m.committee_id, m.status, m.joined_at
    from public.club_members m join public.profiles p on p.id = m.user_id
    where m.club_id = p_club_id and m.status <> 'REMOVED' order by m.id;
end;
$$;

-- Katılımcı + servis biniş listesi (FG-16)
create function public.event_roster(p_event_id bigint)
returns table (full_name text, student_no text, department text, status text, outbound_service boolean,
               return_service boolean, attended boolean, attended_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare v_club bigint;
begin
  select e.club_id into v_club from public.events e where e.id = p_event_id;
  if v_club is null or not (public.can_manage_club(v_club) or public.is_advisor_of(v_club)) then
    raise exception 'Katılımcı listesini görme yetkiniz yok.';
  end if;
  return query select p.full_name, p.student_no, p.department, r.status, r.outbound_service, r.return_service, r.attended, r.attended_at
    from public.event_registrations r join public.profiles p on p.id = r.user_id
    where r.event_id = p_event_id
    order by array_position(array['CONFIRMED','WAITLIST','CANCELLED'], r.status), r.id;
end;
$$;

-- --- Görev panosu ---
create or replace function public._can_edit_task(p_club bigint, p_committee bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_club_lead(p_club) or exists (
    select 1 from public.committees where id = p_committee and club_id = p_club and head_id = (select auth.uid()));
$$;

create function public.save_task(p_id bigint, p_club_id bigint, p jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_id bigint := p_id; v_com bigint := (p->>'committee_id')::bigint; v_who uuid := (p->>'assignee_id')::uuid;
        v_ev bigint := (p->>'event_id')::bigint; t public.tasks; v_due date := nullif(p->>'due_date', '')::date;
begin
  if not public._can_edit_task(p_club_id, v_com) then raise exception 'Bu komiteye görev verme yetkiniz yok.'; end if;
  if v_id is not null then
    select * into t from public.tasks where id = v_id and club_id = p_club_id;
    if t.id is null or not public._can_edit_task(p_club_id, t.committee_id) then raise exception 'Görev bulunamadı.'; end if;
  end if;
  if length(trim(coalesce(p->>'title', ''))) < 3 then raise exception 'Görev başlığı en az 3 karakter olmalıdır.'; end if;
  if v_com is not null and not exists (select 1 from public.committees where id = v_com and club_id = p_club_id) then raise exception 'Komite bu kulübe ait değil.'; end if;
  if v_ev is not null and not exists (select 1 from public.events where id = v_ev and club_id = p_club_id) then raise exception 'Etkinlik bu kulübe ait değil.'; end if;
  -- Önceden bağlanmış açık görevler düzenlenebilir ve teslim edilebilir
  if v_ev is distinct from t.event_id and exists (select 1 from public.events where id = v_ev and (end_time <= now() or status in ('REJECTED','CANCELLED'))) then
    raise exception 'Tamamlanan veya iptal edilen etkinliğe yeni görev bağlanamaz.';
  end if;
  if v_due is not null and v_due > (select (start_time at time zone 'Europe/Istanbul')::date from public.events where id = v_ev) then
    raise exception 'Son tarih etkinlik gününden sonra olamaz.';
  end if;
  if v_due < current_date and not exists (select 1 from public.tasks where id = p_id and due_date = v_due) then
    raise exception 'Son tarih geçmişte olamaz.';
  end if;
  if v_who is not null and not exists (select 1 from public.club_members where club_id = p_club_id and user_id = v_who
       and status = 'ACTIVE' and (v_com is null or committee_id = v_com or role in ('president','vice_president'))) then
    raise exception 'Görev yalnızca ilgili komitenin aktif üyesine atanabilir.';
  end if;
  if v_id is null then
    insert into public.tasks (club_id, title, created_by) values (p_club_id, trim(p->>'title'), (select auth.uid())) returning id into v_id;
  end if;
  update public.tasks set title = trim(p->>'title'), description = p->>'description', committee_id = v_com, event_id = v_ev,
    assignee_id = v_who, due_date = nullif(p->>'due_date', '')::date where id = v_id;
  if v_who is not null and v_who is distinct from t.assignee_id then
    perform public._notify(v_who, 'Size yeni bir görev atandı', trim(p->>'title'), '/panel?k=' || p_club_id || '&t=tasks');
  end if;
  return v_id;
end;
$$;

create function public.set_task_status(p_id bigint, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare t public.tasks;
begin
  select * into t from public.tasks where id = p_id;
  if t.id is null then raise exception 'Görev bulunamadı.'; end if;
  if p_status not in ('TODO','IN_PROGRESS','DONE') then raise exception 'Geçersiz durum.'; end if;
  if not (public._can_edit_task(t.club_id, t.committee_id)
          or (t.assignee_id = (select auth.uid()) and p_status = 'IN_PROGRESS' and t.status = 'TODO')) then
    raise exception 'Görev durumunu değiştirme yetkiniz yok.';
  end if;
  update public.tasks set status = p_status where id = p_id;
end;
$$;

create function public.delete_task(p_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare t public.tasks;
begin
  select * into t from public.tasks where id = p_id;
  if t.id is null or not public._can_edit_task(t.club_id, t.committee_id) then raise exception 'Görevi silme yetkiniz yok.'; end if;
  delete from public.tasks where id = p_id;
  perform public._log('task_delete', 'club', t.club_id::text, t.title);
end;
$$;

create function public.submit_task(p_id bigint, p_note text, p_path text)
returns void language plpgsql security definer set search_path = '' as $$
declare t public.tasks; v_uid uuid := (select auth.uid());
begin
  if coalesce(trim(p_note), '') = '' and p_path is null then raise exception 'Teslim için not veya belge ekleyin.'; end if;
  if p_path is not null and p_path not like v_uid::text || '/%' then raise exception 'Geçersiz belge.'; end if;
  update public.tasks set status = 'SUBMITTED', submission_note = nullif(trim(p_note), ''), submission_path = p_path, submission_bucket = 'task-files', submitted_at = now()
    where id = p_id and assignee_id = v_uid and status in ('TODO','IN_PROGRESS') returning * into t;
  if t.id is null then raise exception 'Yalnızca size atanmış açık görevi teslim edebilirsiniz.'; end if;
  perform public._notify(t.created_by, 'Görev teslim edildi', t.title, '/panel?k=' || t.club_id || '&t=tasks');
end;
$$;

-- --- SKS iletişim + danışman duyurusu ---
create function public.send_sks_message(p_club_id bigint, p_subject text, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (coalesce(public.my_club_role(p_club_id) in ('president','vice_president'), false) or public.is_advisor_of(p_club_id)) then
    raise exception 'SKS''ye mesaj gönderme yetkiniz yok.';
  end if;
  if coalesce(trim(p_subject), '') = '' or coalesce(trim(p_body), '') = '' then raise exception 'Konu ve mesaj zorunludur.'; end if;
  if (select count(*) from public.sks_messages where sender_id = (select auth.uid()) and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Bir saatte en fazla 5 mesaj gönderebilirsiniz.';
  end if;
  insert into public.sks_messages (club_id, sender_id, subject, body) values (p_club_id, (select auth.uid()), trim(p_subject), trim(p_body));
  perform public._notify_sks('Yeni kulüp mesajı', trim(p_subject), '/admin?t=inbox');
end;
$$;

create function public.mark_sks_message_read(p_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_sks() then raise exception 'Yalnızca SKS yetkilisi.'; end if;
  update public.sks_messages set read_at = now() where id = p_id and read_at is null;
end;
$$;

create function public.reply_sks_message(p_id bigint, p_reply text)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.sks_messages;
begin
  if not public.is_sks() then raise exception 'Yalnızca SKS yetkilisi.'; end if;
  update public.sks_messages set reply = nullif(trim(p_reply), ''), replied_at = now(), read_at = coalesce(read_at, now()),
    status = case when coalesce(trim(p_reply), '') = '' then 'CLOSED' else 'ANSWERED' end
  where id = p_id and status = 'OPEN' returning * into m;
  if m.id is null then raise exception 'Açık mesaj bulunamadı.'; end if;
  perform public._notify(m.sender_id, 'SKS mesajınızı ' || case m.status when 'CLOSED' then 'kapattı' else 'yanıtladı' end, m.subject,
    case when exists (select 1 from public.clubs where id = m.club_id and advisor_id = m.sender_id) then '/advisor?t=club' else '/panel?k=' || m.club_id || '&t=contact' end, 'SKS Daire Başkanlığı');
end;
$$;

create function public.advisor_notify(p_club_id bigint, p_scope text, p_title text, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_roles text[];
begin
  if not public.is_advisor_of(p_club_id) then raise exception 'Yalnızca kulübün akademik danışmanı.'; end if;
  if coalesce(trim(p_title), '') = '' then raise exception 'Başlık zorunludur.'; end if;
  v_roles := case p_scope when 'leads' then array['president','vice_president']
                          when 'board' then array['president','vice_president','committee_head']
                          else array['president','vice_president','committee_head','committee_member','member'] end;
  perform public._notify_club(p_club_id, v_roles, trim(p_title), p_body, '/clubs/' || p_club_id,
    (select full_name from public.profiles where id = (select auth.uid())));
  insert into public.advisor_notes (club_id, sender_id, scope, title, body)
  values (p_club_id, (select auth.uid()), p_scope, trim(p_title), nullif(trim(p_body), ''));
  perform public._log('advisor_notify:' || p_scope, 'club', p_club_id::text, p_title);
end;
$$;

-- --- Mekân + ekipman talebi / onay / zimmet (FG-11/12) ---
-- Seçilen aralıkta gerçekten boşta olan adet: o aralığa onaylı talepler ve süresi geçtiği hâlde iade edilmeyenler düşülür
create or replace function public._equipment_free(p_eq bigint, p_start timestamptz, p_end timestamptz, p_except bigint)
returns integer language sql stable security definer set search_path = '' as $$
  select e.total_qty - coalesce((select sum(q.qty)::int from public.reservation_equipment q join public.reservations r on r.id = q.reservation_id
    where q.equipment_id = e.id and r.status = 'APPROVED' and q.custody_status <> 'RETURNED' and r.id is distinct from p_except
      and (tstzrange(r.start_time, r.end_time, '[)') && tstzrange(p_start, p_end, '[)')
           or (q.custody_status = 'DELIVERED' and r.end_time <= now()))), 0)
  from public.equipment e where e.id = p_eq;
$$;

create function public.equipment_availability(p_start timestamptz, p_end timestamptz)
returns table (equipment_id bigint, free integer) language sql stable security definer set search_path = '' as $$
  select id, greatest(public._equipment_free(id, p_start, p_end, null), 0) from public.equipment
  where p_end > p_start and (select public.can_use_reservations());
$$;

create function public.save_venue(p_id bigint, p_name text, p_kind text, p_capacity int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_sks() then raise exception 'Yalnızca SKS yetkilisi.'; end if;
  if length(trim(coalesce(p_name, ''))) < 3 or coalesce(p_capacity, 0) < 1 then raise exception 'Ad ve kapasite girin.'; end if;
  if exists (select 1 from public.venues where name = trim(p_name) and id is distinct from p_id) then raise exception 'Bu adla bir mekân var.'; end if;
  if p_id is null then insert into public.venues (name, kind, capacity) values (trim(p_name), p_kind, p_capacity);
  else update public.venues set name = trim(p_name), kind = p_kind, capacity = p_capacity where id = p_id; end if;
  perform public._log('venue_save', 'venue', p_id::text, p_name);
end;
$$;

create function public.save_equipment(p_id bigint, p_name text, p_total int)
returns void language plpgsql security definer set search_path = '' as $$
declare e public.equipment;
begin
  if not public.is_sks() then raise exception 'Yalnızca SKS yetkilisi.'; end if;
  if length(trim(coalesce(p_name, ''))) < 2 or coalesce(p_total, -1) < 0 then raise exception 'Ad ve adet girin.'; end if;
  if exists (select 1 from public.equipment where name = trim(p_name) and id is distinct from p_id) then raise exception 'Bu adla bir ekipman var.'; end if;
  if p_id is null then insert into public.equipment (name, total_qty, available_qty) values (trim(p_name), p_total, p_total);
  else
    select * into e from public.equipment where id = p_id for update;
    if e.available_qty + p_total - e.total_qty < 0 then raise exception 'Zimmette % adet var; toplam bunun altına inemez.', e.total_qty - e.available_qty; end if;
    update public.equipment set name = trim(p_name), total_qty = p_total, available_qty = e.available_qty + p_total - e.total_qty where id = p_id;
  end if;
  perform public._log('equipment_save', 'equipment', p_id::text, p_name || ' ×' || p_total);
end;
$$;

create function public.request_reservation(
  p_club_id bigint, p_event_id bigint, p_venue_id bigint, p_start timestamptz, p_end timestamptz, p_equipment jsonb, p_purpose text default null
) returns bigint language plpgsql security definer set search_path = '' as $$
declare v_id bigint; r record;
begin
  if not (public.can_manage_club(p_club_id) or public.is_advisor_of(p_club_id)) then raise exception 'Rezervasyon talebi yetkiniz yok.'; end if;
  if not exists (select 1 from public.clubs where id = p_club_id and status = 'ACTIVE') then raise exception 'Kulüp aktif değil.'; end if;
  if p_start is null or p_end is null or p_end <= p_start or p_start < now() then raise exception 'Geçerli ve ileri tarihli bir saat aralığı seçin.'; end if;
  if p_event_id is not null and not exists (select 1 from public.events where id = p_event_id and club_id = p_club_id) then raise exception 'Etkinlik bu kulübe ait değil.'; end if;
  if p_venue_id is null and not exists (select 1 from jsonb_array_elements(coalesce(p_equipment, '[]')) x where (x->>'qty')::int > 0) then
    raise exception 'Salon veya en az bir ekipman seçin.';
  end if;
  if exists (select 1 from public.reservations where venue_id = p_venue_id
             and (status = 'APPROVED' or (status = 'PENDING_SKS' and club_id = p_club_id))
             and tstzrange(start_time, end_time, '[)') && tstzrange(p_start, p_end, '[)')) then
    raise exception 'Bu salon seçilen saat aralığında dolu; mükerrer talep açılamaz.';
  end if;
  insert into public.reservations (club_id, event_id, venue_id, requested_by, start_time, end_time, purpose)
  values (p_club_id, p_event_id, p_venue_id, (select auth.uid()), p_start, p_end, nullif(left(trim(p_purpose), 200), '')) returning id into v_id;
  for r in select (x->>'equipment_id')::bigint as eid, (x->>'qty')::int as qty from jsonb_array_elements(coalesce(p_equipment, '[]')) x loop
    if r.qty < 1 then continue; end if;
    if coalesce(public._equipment_free(r.eid, p_start, p_end, v_id), 0) < r.qty then
      raise exception 'Stok yetersiz: %', coalesce((select name || ' (bu saatte boşta ' || greatest(public._equipment_free(id, p_start, p_end, v_id), 0) || ')' from public.equipment where id = r.eid), 'bilinmeyen ekipman');
    end if;
    insert into public.reservation_equipment (reservation_id, equipment_id, qty) values (v_id, r.eid, r.qty);
  end loop;
  perform public._notify_sks('Yeni salon/ekipman talebi', (select name from public.clubs where id = p_club_id), '/admin?t=reservations');
  perform public._log('reservation_request', 'reservation', v_id::text, null);
  return v_id;
end;
$$;

create function public.sks_review_reservation(p_res_id bigint, p_decision text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.reservations; x record;
begin
  if not public.is_sks() then raise exception 'Yalnızca SKS yetkilisi.'; end if;
  if p_decision not in ('approve','reject') then raise exception 'Geçersiz karar.'; end if;
  if p_decision = 'approve' then -- eşzamanlı onaylar aynı stoğu iki kez dağıtamasın
    perform 1 from public.equipment where id in (select equipment_id from public.reservation_equipment where reservation_id = p_res_id) order by id for update;
    for x in select e.name, q.qty, public._equipment_free(e.id, s.start_time, s.end_time, s.id) as free
      from public.reservation_equipment q join public.equipment e on e.id = q.equipment_id join public.reservations s on s.id = q.reservation_id
      where s.id = p_res_id loop
      if x.free < x.qty then raise exception 'Stok yetersiz: % (bu saatte boşta %)', x.name, greatest(x.free, 0); end if;
    end loop;
  end if;
  begin
    update public.reservations set status = case p_decision when 'approve' then 'APPROVED' else 'REJECTED' end
      where id = p_res_id and status = 'PENDING_SKS' returning * into r;
  exception when exclusion_violation then
    raise exception 'Çakışma: bu salon seçilen saat aralığında zaten onaylı (TR-05).';
  end;
  if r.id is null then raise exception 'Bekleyen talep bulunamadı.'; end if;
  insert into public.reservation_reviews (reservation_id, decision, note, reviewer_id) values (r.id, p_decision, nullif(trim(p_note), ''), (select auth.uid()));
  perform public._notify_decision(r.club_id, r.requested_by, 'Salon talebiniz ' || case p_decision when 'approve' then 'onaylandı' else 'reddedildi' end,
    coalesce((select name from public.venues where id = r.venue_id), 'Ekipman talebi') || case p_decision when 'approve' then ' onaylandı' else ' reddedildi' end,
    p_decision = 'approve', nullif(trim(p_note), ''), '/reservations', 'SKS Daire Başkanlığı');
  perform public._log('reservation_review:' || p_decision, 'reservation', p_res_id::text, p_note);
end;
$$;

create function public.set_equipment_custody(p_res_eq_id bigint, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare x public.reservation_equipment;
begin
  if not public.is_sks() then raise exception 'Yalnızca SKS yetkilisi.'; end if;
  select q.* into x from public.reservation_equipment q join public.reservations r on r.id = q.reservation_id
    where q.id = p_res_eq_id and r.status = 'APPROVED' for update of q;
  if x.id is null then raise exception 'Onaylı rezervasyona ait ekipman bulunamadı.'; end if;
  if p_status = 'DELIVERED' and x.custody_status = 'REQUESTED' then
    update public.equipment set available_qty = available_qty - x.qty where id = x.equipment_id and available_qty >= x.qty;
    if not found then raise exception 'Depoda yeterli stok yok.'; end if;
    update public.reservation_equipment set custody_status = 'DELIVERED', delivered_at = now() where id = x.id;
  elsif p_status = 'RETURNED' and x.custody_status = 'DELIVERED' then
    update public.equipment set available_qty = least(available_qty + x.qty, total_qty) where id = x.equipment_id;
    update public.reservation_equipment set custody_status = 'RETURNED', returned_at = now() where id = x.id;
  else
    raise exception 'Geçersiz zimmet geçişi: % -> %', x.custody_status, p_status;
  end if;
  perform public._log('custody:' || p_status, 'reservation_equipment', p_res_eq_id::text,
    (select name from public.equipment where id = x.equipment_id) || ' ×' || x.qty);
end;
$$;

-- --- Etkinlik sonuç bildirimi (Yönerge EK-6): başkan veya yardımcısı doldurur, SKS inceler ---
create function public.save_event_report(p_event_id bigint, p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare e public.events;
begin
  select * into e from public.events where id = p_event_id;
  if e.id is null or not public.is_club_lead(e.club_id) then raise exception 'Sonuç bildirimini yalnızca kulüp başkanı veya yardımcısı verebilir.'; end if;
  if e.status <> 'APPROVED' or e.end_time > now() then raise exception 'Sonuç bildirimi etkinlik tamamlandıktan sonra verilir.'; end if;
  if length(trim(coalesce(p->>'summary', ''))) < 20 then raise exception 'Etkinliğin içeriğini ve sonucunu en az 20 karakterle anlatın.'; end if;
  if coalesce((p->>'participant_count')::int, -1) < 0 then raise exception 'Katılımcı sayısını yazın.'; end if;
  insert into public.event_reports (event_id, summary, speakers, partners, participant_count, certificate_count, cash_income, in_kind_income, submitted_by)
  values (e.id, trim(p->>'summary'), nullif(trim(p->>'speakers'), ''), nullif(trim(p->>'partners'), ''), (p->>'participant_count')::int,
    greatest(coalesce((p->>'certificate_count')::int, 0), 0), greatest(coalesce((p->>'cash_income')::numeric, 0), 0), nullif(trim(p->>'in_kind_income'), ''), (select auth.uid()))
  on conflict (event_id) do update set summary = excluded.summary, speakers = excluded.speakers, partners = excluded.partners,
    participant_count = excluded.participant_count, certificate_count = excluded.certificate_count, cash_income = excluded.cash_income,
    in_kind_income = excluded.in_kind_income, submitted_by = excluded.submitted_by, submitted_at = now(), status = 'SUBMITTED'
  where public.event_reports.status <> 'APPROVED';
  if not found then raise exception 'Onaylanan sonuç bildirimi değiştirilemez.'; end if;
  perform public._notify_sks('Etkinlik sonuç bildirimi geldi', e.title, '/admin?t=reports');
  perform public._log('report_submit', 'event', e.id::text, e.title);
end;
$$;

create function public.review_event_report(p_event_id bigint, p_decision text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare e public.events; v_note text := nullif(trim(p_note), '');
begin
  if not public.is_sks() then raise exception 'Yalnızca SKS yetkilisi.'; end if;
  if p_decision not in ('approve','revise') then raise exception 'Geçersiz karar.'; end if;
  if p_decision = 'revise' and v_note is null then raise exception 'Gerekçe zorunludur.'; end if;
  update public.event_reports set status = case p_decision when 'approve' then 'APPROVED' else 'REVISION' end, review_note = v_note,
    reviewed_by = (select auth.uid()), reviewed_at = now() where event_id = p_event_id and status = 'SUBMITTED';
  if not found then raise exception 'İnceleme bekleyen sonuç bildirimi bulunamadı.'; end if;
  select * into e from public.events where id = p_event_id;
  perform public._notify_club(e.club_id, array['president','vice_president'], 'Sonuç bildirimi: SKS kararı',
    e.title || case p_decision when 'approve' then ' kabul edildi.' || coalesce(' Not: ' || v_note, '') else ' için revizyon istendi: ' || v_note end,
    '/panel?k=' || e.club_id || '&t=events', 'SKS Daire Başkanlığı');
  perform public._log('report_review:' || p_decision, 'event', e.id::text, p_note);
end;
$$;

-- --- Karar defteri ---
create function public.save_meeting(p_id bigint, p_club_id bigint, p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare v_on date := nullif(p->>'held_on', '')::date;
begin
  if not public.is_club_lead(p_club_id) then raise exception 'Karar defterini yalnızca kulüp başkanı veya yardımcısı düzenleyebilir.'; end if;
  if coalesce(p->>'kind', '') not in ('general','board','audit') then raise exception 'Toplantı türünü seçin.'; end if;
  if v_on is null or v_on > (now() at time zone 'Europe/Istanbul')::date then raise exception 'Toplantı tarihi bugün veya daha önce olmalıdır.'; end if;
  if length(trim(coalesce(p->>'decisions', ''))) < 10 then raise exception 'Alınan kararları en az 10 karakterle yazın.'; end if;
  if p_id is null then
    insert into public.club_meetings (club_id, kind, held_on, attendee_count, decisions, created_by)
    values (p_club_id, p->>'kind', v_on, (p->>'attendee_count')::int, trim(p->>'decisions'), (select auth.uid()));
  else
    update public.club_meetings set kind = p->>'kind', held_on = v_on, attendee_count = (p->>'attendee_count')::int, decisions = trim(p->>'decisions')
      where id = p_id and club_id = p_club_id;
    if not found then raise exception 'Toplantı kaydı bulunamadı.'; end if;
  end if;
  perform public._log('meeting_save', 'club', p_club_id::text, (p->>'kind') || ' ' || v_on);
end;
$$;

create function public.delete_meeting(p_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.club_meetings;
begin
  select * into m from public.club_meetings where id = p_id;
  if m.id is null or not public.is_club_lead(m.club_id) then raise exception 'Karar defterini yalnızca kulüp başkanı veya yardımcısı düzenleyebilir.'; end if;
  delete from public.club_meetings where id = p_id;
  perform public._log('meeting_delete', 'club', m.club_id::text, m.kind || ' ' || m.held_on || ': ' || left(m.decisions, 300));
end;
$$;

-- --- Katılım belgesi: kod, kayıt numarasının imzasıdır; ayrıca saklanmaz, elle üretilemez ---
create or replace function public._cert_code(p_reg bigint)
returns text language sql stable security definer set search_path = '' as $$
  select p_reg || '-' || upper(left(public._qr_sign('CERT.' || p_reg), 12));
$$;

create function public.event_certificate(p_event_id bigint)
returns json language plpgsql stable security definer set search_path = '' as $$
declare v json;
begin
  select json_build_object('code', public._cert_code(r.id), 'full_name', p.full_name, 'title', e.title, 'club', c.name,
      'start_time', e.start_time, 'end_time', e.end_time, 'location', e.location, 'mode', e.mode) into v
    from public.event_registrations r join public.events e on e.id = r.event_id join public.clubs c on c.id = e.club_id join public.profiles p on p.id = r.user_id
    where r.event_id = p_event_id and r.user_id = (select auth.uid()) and r.attended and e.status = 'APPROVED' and e.end_time <= now();
  if v is null then raise exception 'Katılım belgesi, etkinlik bitince yoklaması alınmış katılımcılara verilir.'; end if;
  return v;
end;
$$;

-- Belgeyi eline alan herkes doğrulayabilir; katılımcının adı gizlenerek gösterilir (KVKK)
create function public.verify_certificate(p_code text)
returns table (title text, club text, start_time timestamptz, end_time timestamptz, holder text)
language sql stable security definer set search_path = '' as $$
  select e.title, c.name, e.start_time, e.end_time, regexp_replace(p.full_name, '(\S)\S+', '\1***', 'g')
  from public.event_registrations r join public.events e on e.id = r.event_id join public.clubs c on c.id = e.club_id join public.profiles p on p.id = r.user_id
  where upper(trim(p_code)) ~ '^[0-9]{1,15}-[0-9A-F]{12}$' and r.id = split_part(trim(p_code), '-', 1)::bigint
    and r.attended and public._cert_code(r.id) = upper(trim(p_code));
$$;

-- --- Otomatik hatırlatmalar: aynı anahtar kişiye bir kez gider, işlev istendiği kadar çalıştırılabilir ---
create or replace function public._run_reminders()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer; v_today date := (now() at time zone 'Europe/Istanbul')::date;
begin
  with late as ( -- sonuç bildirimi verilmemiş, son iki ayda biten etkinlikler
    select e.id, e.club_id, e.title, public._add_workdays((e.end_time at time zone 'Europe/Istanbul')::date, 15) < v_today as overdue
    from public.events e where e.status = 'APPROVED' and e.end_time between now() - interval '60 days' and now()
      and not exists (select 1 from public.event_reports t where t.event_id = e.id)
  ), due (user_id, key, title, body, link) as (
    select r.user_id, 'event:' || e.id, 'Etkinliğinize bir günden az kaldı', e.title, '/events/' || e.id
      from public.events e join public.event_registrations r on r.event_id = e.id and r.status = 'CONFIRMED'
      where e.status = 'APPROVED' and e.start_time > now() and e.start_time <= now() + interval '24 hours'
    union all
    select r.user_id, 'feedback:' || e.id, 'Katıldığınız etkinliği değerlendirin', e.title, '/events/' || e.id
      from public.events e join public.event_registrations r on r.event_id = e.id and r.attended
      where e.status = 'APPROVED' and e.end_time between now() - interval '7 days' and now()
        and not exists (select 1 from public.event_feedback f where f.event_id = e.id and f.user_id = r.user_id)
    union all
    select t.assignee_id, 'task:' || t.id || ':' || t.due_date, 'Görevin son tarihi yaklaşıyor', t.title, '/panel?k=' || t.club_id || '&t=tasks'
      from public.tasks t where t.status in ('TODO','IN_PROGRESS') and t.due_date between v_today and v_today + 1
    union all
    select t.assignee_id, 'task-late:' || t.id || ':' || t.due_date, 'Görevin son tarihi geçti', t.title, '/panel?k=' || t.club_id || '&t=tasks'
      from public.tasks t where t.status in ('TODO','IN_PROGRESS') and t.due_date between v_today - 14 and v_today - 1
    union all
    select case e.status when 'PENDING_ADVISOR' then c.advisor_id else s.id end, 'wait:event:' || e.id || ':' || e.status, 'Talep üç gündür onayınızı bekliyor', c.name || ' · ' || e.title,
        case e.status when 'PENDING_ADVISOR' then '/advisor' else '/admin?t=requests' end
      from public.events e join public.clubs c on c.id = e.club_id
      left join public.profiles s on e.status = 'PENDING_SKS' and s.global_role::text in ('sks_admin','super_admin')
      where e.status in ('PENDING_ADVISOR','PENDING_SKS') and e.start_time > now()
        and greatest(e.created_at, (select max(v.created_at) from public.event_reviews v where v.event_id = e.id)) < now() - interval '3 days'
    union all
    select case c.status when 'PENDING_ADVISOR' then c.advisor_id else s.id end, 'wait:club:' || c.id || ':' || c.status, 'Talep üç gündür onayınızı bekliyor', c.name,
        case c.status when 'PENDING_ADVISOR' then '/advisor' else '/admin?t=requests' end
      from public.clubs c left join public.profiles s on c.status = 'PENDING_SKS' and s.global_role::text in ('sks_admin','super_admin')
      where c.status in ('PENDING_ADVISOR','PENDING_SKS') and c.created_at < now() - interval '3 days'
    union all
    select x.u, 'custody:' || q.id, 'Ekipman iadesi gecikti', i.name || ' ×' || q.qty, '/reservations'
      from public.reservation_equipment q join public.reservations r on r.id = q.reservation_id join public.equipment i on i.id = q.equipment_id
      cross join lateral (select r.requested_by as u
        union select user_id from public.club_members where club_id = r.club_id and status = 'ACTIVE' and role in ('president','vice_president')
        union select id from public.profiles where global_role::text in ('sks_admin','super_admin')) x
      where q.custody_status = 'DELIVERED' and r.end_time < now()
    union all
    select m.user_id, 'report:' || l.id || case when l.overdue then ':late' else '' end,
        case when l.overdue then 'Sonuç bildirimi gecikti' else 'Etkinlik sonuç bildirimi bekleniyor' end, l.title, '/panel?k=' || l.club_id || '&t=events'
      from late l join public.club_members m on m.club_id = l.club_id and m.status = 'ACTIVE' and m.role in ('president','vice_president')
    union all
    select c.advisor_id, 'report:' || l.id || ':late', 'Sonuç bildirimi gecikti', c.name || ' · ' || l.title, '/advisor?t=club'
      from late l join public.clubs c on c.id = l.club_id where l.overdue
  )
  insert into public.notifications (user_id, remind_key, title, body, link)
  select user_id, key, title, body, link from due where user_id is not null
  on conflict (user_id, remind_key) do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

-- Zamanlayıcı kurulu olmasa da çalışır: portalı kullanan tarayıcılar çağırır, en fazla 15 dakikada bir işlenir
create function public.tick()
returns integer language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then return 0; end if;
  insert into private.app_state (key, at) values ('reminders', '-infinity') on conflict (key) do nothing;
  update private.app_state set at = now() where key = 'reminders' and at < now() - interval '15 minutes';
  if not found then return 0; end if;
  return public._run_reminders();
end;
$$;

-- Supabase'de pg_cron açıksa hatırlatmalar kimse girmese de üretilir
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    execute $job$ select cron.schedule('kostu-base-hatirlatma', '*/15 * * * *', 'select public._run_reminders()') $job$;
  end if;
end $$;

-- =====================================================================
-- 5b. SÜPER ADMİN (FG-28) — sistem yönetimi
-- Her fonksiyon is_super() ile açılır ve denetim kaydına yazılır. Hesap açma ve şifre atama Supabase Auth'un
-- yönetici ucunu gerektirir: sunucudaki /api/admin/users önce buradaki denetimi, sonra o ucu çağırır.
-- =====================================================================
create function public.super_prepare_account(p_email text, p_full_name text, p_role text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_mail text := lower(trim(coalesce(p_email, ''))); v_no text; v_ticket uuid;
begin
  if not public.is_super() then raise exception 'Yalnızca süper admin.'; end if;
  if v_mail !~ '^[^@\s]+@(ogrenci\.)?kocaelisaglik\.edu\.tr$' then
    raise exception 'Yalnızca @kocaelisaglik.edu.tr ve @ogrenci.kocaelisaglik.edu.tr e-postaları kabul edilir.';
  end if;
  if length(trim(coalesce(p_full_name, ''))) < 3 then raise exception 'Ad soyad zorunludur.'; end if;
  if coalesce(p_role, '') not in ('student','academic_advisor','sks_admin','super_admin') then raise exception 'Geçersiz rol.'; end if;
  v_no := substring(v_mail from '^([0-9]{9})@');
  if exists (select 1 from auth.users where lower(email) = v_mail)
     or exists (select 1 from public.profiles where email = v_mail or student_no = v_no) then
    raise exception 'Bu e-posta veya öğrenci numarasıyla açılmış bir hesap var.';
  end if;
  delete from private.new_accounts where created_at < now() - interval '10 minutes';
  insert into private.new_accounts (email, full_name, role, created_by) values (v_mail, trim(p_full_name), p_role, (select auth.uid()))
  on conflict (email) do update set full_name = excluded.full_name, role = excluded.role, created_by = excluded.created_by,
    ticket = gen_random_uuid(), created_at = now()
  returning ticket into v_ticket;
  return v_ticket;
end;
$$;

-- Ad ve birim bilgileri; katılım belgesindeki ad da buradan gelir. Giriş e-postası ve e-postadan gelen numara değişmez.
create function public.super_save_user(p_user uuid, p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.profiles; v_name text := trim(coalesce(p->>'full_name', '')); v_no text := nullif(trim(p->>'student_no'), '');
begin
  if not public.is_super() then raise exception 'Yalnızca süper admin.'; end if;
  select * into v from public.profiles where id = p_user and email not like 'kapali-%' for update;
  if v.id is null then raise exception 'Kullanıcı bulunamadı: %', p_user; end if;
  if length(v_name) < 3 then raise exception 'Ad soyad zorunludur.'; end if;
  if split_part(v.email, '@', 1) ~ '^[0-9]{9}$' then v_no := v.student_no; end if;
  if v_no !~ '^[0-9]{9}$' then raise exception 'Öğrenci numarası 9 haneli olmalıdır.'; end if;
  if exists (select 1 from public.profiles where student_no = v_no and id <> v.id) then
    raise exception 'Bu öğrenci numarası başka bir hesapta kayıtlı.';
  end if;
  update public.profiles set full_name = v_name, student_no = v_no, faculty = nullif(trim(p->>'faculty'), ''),
    department = nullif(trim(p->>'department'), ''), class_level = nullif(trim(p->>'class_level'), '') where id = v.id;
  update public.clubs set advisor_name = v_name where advisor_id = v.id;
  perform public._log('account_edit', 'profile', v.id::text, case when v_name = v.full_name then v_name else v.full_name || ' → ' || v_name end);
end;
$$;

-- Önce p_done = false ile yetki ve hedef denetlenir; şifre atanınca p_done = true ile açık oturumlar kapanır ve kayıt düşülür
create function public.super_password_reset(p_user uuid, p_done boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.profiles;
begin
  if not public.is_super() then raise exception 'Yalnızca süper admin.'; end if;
  select * into v from public.profiles where id = p_user and email not like 'kapali-%';
  if v.id is null then raise exception 'Kullanıcı bulunamadı: %', p_user; end if;
  if v.id = (select auth.uid()) then raise exception 'Kendi şifrenizi Profilim sayfasından değiştirin.'; end if;
  if p_done then
    delete from auth.sessions where user_id = v.id;
    perform public._log('password_set', 'profile', v.id::text, v.full_name);
  end if;
end;
$$;

-- Kalıcı silme. Kişinin kayıtları, yorumları ve katılım belgeleri de gider; saklanması gerekiyorsa hesap kapatılır (sks_set_account).
create function public.super_delete_user(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.profiles; v_clubs text; r record;
begin
  if not public.is_super() then raise exception 'Yalnızca süper admin.'; end if;
  select * into v from public.profiles where id = p_user for update;
  if v.id is null then raise exception 'Kullanıcı bulunamadı: %', p_user; end if;
  if v.id = (select auth.uid()) then raise exception 'Kendi hesabınızı silemezsiniz.'; end if;
  select string_agg(name, ', ' order by name) into v_clubs from public.clubs
    where status in ('ACTIVE','CLOSED') and v.id in (president_id, advisor_id);
  if v_clubs is not null then
    raise exception 'Önce bu kulüplere yeni başkan veya danışman atayın ya da kulüpleri silin: %', v_clubs;
  end if;
  -- Gelecek etkinliklerdeki yeri yedek listeye açılır
  for r in select g.event_id from public.event_registrations g join public.events e on e.id = g.event_id
           where g.user_id = v.id and g.status <> 'CANCELLED' and not g.attended and e.status = 'APPROVED' and e.start_time > now() loop
    perform public._cancel_registration(r.event_id, v.id);
  end loop;
  -- Kendi başvurusu düşer; danışman olarak seçildiği başvuru, yeni danışman seçilsin diye kurucusuna döner
  update public.clubs set status = 'REJECTED', review_note = 'Başvuru sahibinin hesabı silindi.'
    where founder_id = v.id and status in ('PENDING_ADVISOR','PENDING_SKS','REVISION');
  for r in update public.clubs set status = 'REVISION', review_note = 'Seçilen danışmanın hesabı silindi. Yeni bir danışman seçin.'
           where advisor_id = v.id and status in ('PENDING_ADVISOR','PENDING_SKS') returning name, founder_id, review_note loop
    perform public._notify(r.founder_id, 'Kulüp başvurunuz: SKS kararı', r.name || ' için revizyon istendi: ' || r.review_note, '/clubs', 'SKS Daire Başkanlığı');
  end loop;
  update public.clubs set founder_id = null where founder_id = v.id;
  update public.clubs set advisor_id = null, advisor_name = null where advisor_id = v.id;
  delete from public.event_feedback where user_id = v.id;
  delete from public.event_registrations where user_id = v.id;
  delete from public.club_comments where user_id = v.id;
  delete from public.club_members where user_id = v.id;
  update public.audit_log set actor_name = 'Silinmiş hesap' where actor_id = v.id;
  begin
    delete from auth.users where id = v.id; -- profil, bildirimler ve abonelikler zincirleme gider
  exception when foreign_key_violation then
    raise exception 'Bu hesaba bağlı silinemeyen kayıtlar var. Bunun yerine hesabı kapatın.';
  end;
  perform public._log('account_delete', 'profile', v.id::text, v.full_name || ' · ' || v.email);
end;
$$;

-- Kulübün adı, kategorisi, fakültesi ve kuruluş tarihi; kalan alanlar update_club kurallarıyla yazılır
create function public.super_save_club(p_club_id bigint, p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.clubs; v_name text := trim(coalesce(p->>'name', '')); v_slug text;
begin
  if not public.is_super() then raise exception 'Yalnızca süper admin.'; end if;
  select * into c from public.clubs where id = p_club_id for update;
  if c.id is null then raise exception 'Kulüp bulunamadı.'; end if;
  if length(v_name) < 3 then raise exception 'Kulüp adı en az 3 karakter olmalıdır.'; end if;
  v_slug := case when v_name = c.name then c.slug else public._slug(v_name) end;
  if exists (select 1 from public.clubs where slug = v_slug and id <> c.id) then raise exception 'Bu adla bir kulüp zaten var.'; end if;
  update public.clubs set name = v_name, slug = v_slug, category = coalesce(nullif(p->>'category', ''), category),
    faculty = nullif(p->>'faculty', ''), founded_on = nullif(p->>'founded_on', '')::date where id = c.id;
  if v_name <> c.name then perform public._log('club_rename', 'club', c.id::text, c.name || ' → ' || v_name); end if;
  perform public.update_club(p_club_id, p);
end;
$$;

-- Her durumdaki etkinliği, onay aşamasını değiştirmeden düzenler. Kulübün formundaki alan kuralları geçerlidir;
-- geçmiş tarih ve iki gün kuralı aranmaz. Bağlı salon ve ekipman ayırmaları etkinlikle birlikte taşınır.
create function public.super_save_event(p_id bigint, p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  o public.events; n public.events; r record; x record; v_ids bigint[]; v_n int; v_no int; v_nr int;
  v_com bigint := (p->>'committee_id')::bigint; v_venue bigint := (p->>'venue_id')::bigint; v_loc text := p->>'location';
  v_start timestamptz := (p->>'start')::timestamptz; v_end timestamptz := (p->>'end')::timestamptz;
  v_so int := greatest(coalesce((p->>'sq_out')::int, 0), 0); v_sr int := greatest(coalesce((p->>'sq_ret')::int, 0), 0);
  v_ot timestamptz := (p->>'out_time')::timestamptz; v_rt timestamptz := (p->>'ret_time')::timestamptz;
  v_day date := ((p->>'start')::timestamptz at time zone 'Europe/Istanbul')::date;
  v_from timestamptz; v_to timestamptz; v_at bigint; v_moved boolean;
begin
  if not public.is_super() then raise exception 'Yalnızca süper admin.'; end if;
  select * into o from public.events where id = p_id for update;
  if o.id is null then raise exception 'Kayıt bulunamadı. Sayfayı yenileyin.'; end if;
  if length(trim(coalesce(p->>'title', ''))) < 3 then raise exception 'Etkinlik başlığı en az 3 karakter olmalıdır.'; end if;
  if v_start is null or v_end is null or v_end <= v_start then raise exception 'Bitiş saati başlangıçtan sonra olmalıdır.'; end if;
  if v_day <> (o.start_time at time zone 'Europe/Istanbul')::date and o.status in ('PENDING_ADVISOR','PENDING_SKS','APPROVED')
     and exists (select 1 from public.events where club_id = o.club_id and id <> o.id and status in ('PENDING_ADVISOR','PENDING_SKS','APPROVED')
                 and (start_time at time zone 'Europe/Istanbul')::date = v_day) then
    raise exception 'Kulübünüzün bu tarihte zaten bir etkinliği var. Aynı güne tek etkinlik açılabilir.';
  end if;
  v_moved := (v_start, v_end, v_venue) is distinct from (o.start_time, o.end_time, o.venue_id);
  if v_venue is not null then
    select name into v_loc from public.venues where id = v_venue;
    if v_loc is null then raise exception 'Salon bulunamadı.'; end if;
    if v_moved and v_end > now() and exists (select 1 from public.reservations where venue_id = v_venue and status = 'APPROVED'
         and event_id is distinct from o.id and tstzrange(start_time, end_time, '[)') && tstzrange(v_start, v_end, '[)')) then
      raise exception '% seçilen saatte dolu.', v_loc;
    end if;
  end if;
  if coalesce((p->>'quota')::int, 0) < 1 then raise exception 'Kontenjan en az 1 olmalıdır.'; end if;
  if v_com is not null and not exists (select 1 from public.committees where id = v_com and club_id = o.club_id) then
    raise exception 'Komite bu kulübe ait değil.';
  end if;
  if v_so > 0 and (coalesce(p->>'out_point', '') = '' or coalesce(p->>'out_arrival', '') = '' or v_ot is null or v_ot > v_start) then
    raise exception 'Gidiş servisi için kalkış/varış noktası ve etkinlikten önce bir saat girilmelidir.';
  end if;
  if v_sr > 0 and (coalesce(p->>'ret_departure', '') = '' or coalesce(p->>'ret_point', '') = '' or v_rt is null or v_rt < v_end) then
    raise exception 'Dönüş servisi için kalkış/bırakış noktası ve etkinlik bitişinden sonra bir saat girilmelidir.';
  end if;
  select count(*), count(*) filter (where outbound_service), count(*) filter (where return_service) into v_n, v_no, v_nr
    from public.event_registrations where event_id = o.id and status = 'CONFIRMED';
  if (p->>'quota')::int < least(v_n, o.quota) or v_so < least(v_no, o.service_quota_out) or v_sr < least(v_nr, o.service_quota_return) then
    raise exception 'Kontenjan veya koltuk sayısı, kayıtlı kişi sayısının altına inemez.';
  end if;

  update public.events set title = trim(p->>'title'), description = p->>'description', committee_id = v_com,
    category = coalesce(nullif(p->>'category', ''), 'Etkinlik'), mode = coalesce(nullif(p->>'mode', ''), 'Yüz yüze'),
    start_time = v_start, end_time = v_end, location = v_loc, venue_id = v_venue, quota = (p->>'quota')::int,
    outbound_point   = case when v_so > 0 then p->>'out_point' end,
    outbound_arrival = case when v_so > 0 then p->>'out_arrival' end,
    outbound_time    = case when v_so > 0 then v_ot end,
    return_departure = case when v_sr > 0 then p->>'ret_departure' end,
    return_point     = case when v_sr > 0 then p->>'ret_point' end,
    return_time      = case when v_sr > 0 then v_rt end,
    service_quota_out = v_so, service_quota_return = v_sr, poster_url = nullif(p->>'poster_url', '')
  where id = o.id returning * into n;

  if v_moved then
    -- Aynı etkinliğin iki ayırması taşınırken birbirine çarpmasın diye onay önce kaldırılır, yeni saatte geri verilir
    v_ids := array(select id from public.reservations where event_id = o.id and status = 'APPROVED');
    update public.reservations set status = 'PENDING_SKS' where id = any (v_ids);
    for r in select v.*, exists (select 1 from public.reservation_equipment q where q.reservation_id = v.id) as has_equipment
             from public.reservations v where v.event_id = o.id and v.status <> 'REJECTED' order by v.id loop
      v_from := r.start_time + (n.start_time - o.start_time);
      v_to := r.end_time + case when r.start_time <= o.start_time and r.end_time >= o.end_time then n.end_time - o.end_time else n.start_time - o.start_time end;
      v_at := case when r.venue_id = o.venue_id then n.venue_id else r.venue_id end;
      if v_at is null and not r.has_equipment then
        update public.reservations set status = 'REJECTED', note = 'Etkinliğin salonu değişti' where id = r.id;
        continue;
      end if;
      if r.id = any (v_ids) and v_to > now() then
        for x in select e.name, q.qty, public._equipment_free(e.id, v_from, v_to, r.id) as free from public.reservation_equipment q
                 join public.equipment e on e.id = q.equipment_id where q.reservation_id = r.id and q.custody_status <> 'RETURNED' loop
          if x.free < x.qty then raise exception 'Stok yetersiz: % (bu saatte boşta %)', x.name, greatest(x.free, 0); end if;
        end loop;
      end if;
      begin
        update public.reservations set start_time = v_from, end_time = v_to, venue_id = v_at,
          status = case when r.id = any (v_ids) then 'APPROVED' else r.status end where id = r.id;
      exception when exclusion_violation then
        raise exception '% seçilen saatte dolu.', (select name from public.venues where id = v_at);
      end;
    end loop;
    -- Yayındaki etkinliğin yeni salonu da kilitlenir (FG-11)
    if n.status = 'APPROVED' and n.end_time > now() and n.venue_id is not null and not exists (
      select 1 from public.reservations where event_id = n.id and venue_id = n.venue_id and status <> 'REJECTED') then
      insert into public.reservations (club_id, event_id, venue_id, requested_by, start_time, end_time, status)
      values (n.club_id, n.id, n.venue_id, n.created_by, n.start_time, n.end_time, 'APPROVED');
    end if;
  end if;

  if n.status = 'APPROVED' and n.start_time > now() then
    loop -- büyüyen kontenjana yedek listeden sırayla alınır
      select count(*) into v_n from public.event_registrations where event_id = n.id and status = 'CONFIRMED';
      exit when v_n >= n.quota;
      exit when not public._promote_next(n);
    end loop;
    if (n.start_time, n.end_time, n.location) is distinct from (o.start_time, o.end_time, o.location) then
      insert into public.notifications (user_id, title, body, link, sender)
      select distinct u, 'Etkinlik bilgisi değişti', n.title || ' · ' || to_char(n.start_time at time zone 'Europe/Istanbul', 'DD.MM.YYYY HH24:MI')
        || coalesce(' · ' || nullif(n.location, ''), ''), '/events/' || n.id, 'SKS Daire Başkanlığı'
      from (select user_id as u from public.event_registrations where event_id = n.id and status <> 'CANCELLED'
            union select user_id from public.club_members where club_id = n.club_id and status = 'ACTIVE' and role in ('president','vice_president','committee_head')
            union select advisor_id from public.clubs where id = n.club_id) y where u is not null;
      -- İleri alınan etkinliğin "bir günden az kaldı" hatırlatması yeni tarihinde yeniden gider
      update public.notifications set remind_key = null where remind_key = 'event:' || n.id and n.start_time > now() + interval '24 hours';
    end if;
  end if;
  perform public._log('event_edit', 'event', n.id::text, case when n.title = o.title then n.title else o.title || ' → ' || n.title end);
end;
$$;

create function public.super_save_announcement(p_id bigint, p_title text, p_body text, p_pinned boolean, p_expires date, p_image text)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.announcements;
begin
  if not public.is_super() then raise exception 'Yalnızca süper admin.'; end if;
  select * into a from public.announcements where id = p_id for update;
  if a.id is null then raise exception 'Kayıt bulunamadı. Sayfayı yenileyin.'; end if;
  if coalesce(trim(p_title), '') = '' then raise exception 'Başlık zorunludur.'; end if;
  if p_expires < current_date and p_expires is distinct from a.expires_at then raise exception 'Bitiş tarihi geçmiş olamaz.'; end if;
  if p_image !~ '^(https://|/images/)' then raise exception 'Geçersiz görsel adresi.'; end if;
  update public.announcements set title = trim(p_title), body = p_body, pinned = coalesce(p_pinned, false), expires_at = p_expires, image_url = p_image
    where id = a.id;
  perform public._log('announcement_edit', 'announcement', a.id::text, trim(p_title));
end;
$$;

-- Kulübün veya etkinliğin video bağlantıları; boş bırakılan bağlantı kalkar
create function public.super_set_video(p_type text, p_id bigint, p_youtube text, p_instagram text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_name text; v_yt text := nullif(trim(p_youtube), ''); v_ig text := nullif(trim(p_instagram), '');
begin
  if not public.is_super() then raise exception 'Yalnızca süper admin.'; end if;
  perform public._check_videos(v_yt, v_ig);
  if p_type = 'club' then
    update public.clubs set video_youtube = v_yt, video_instagram = v_ig, updated_at = now() where id = p_id returning name into v_name;
  elsif p_type = 'event' then
    update public.events set video_youtube = v_yt, video_instagram = v_ig where id = p_id returning title into v_name;
  end if;
  if v_name is null then raise exception 'Kayıt bulunamadı. Sayfayı yenileyin.'; end if;
  perform public._log('video_edit', p_type, p_id::text, concat_ws(' · ', v_name, case when v_yt is not null then 'YouTube' end, case when v_ig is not null then 'Instagram' end));
end;
$$;

-- Depoya yüklenmiş görselin yolu; siteyle gelen veya dışarıdan bağlanan görselde boş döner
create or replace function public._media_path(p_url text)
returns text language sql immutable set search_path = '' as $$
  select nullif(split_part(split_part(p_url, '/object/public/club-media/', 2), '?', 1), '');
$$;

create or replace function public._delete_reservations(p_ids bigint[])
returns void language sql security definer set search_path = '' as $$
  delete from public.reservation_reviews where reservation_id = any (p_ids);
  delete from public.reservation_equipment where reservation_id = any (p_ids);
  delete from public.reservations where id = any (p_ids);
$$;

-- Etkinliği kayıtları, değerlendirmeleri ve ayırmalarıyla siler; bağlı görevler kulüpte kalır
create or replace function public._delete_event(v public.events)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if v.status = 'APPROVED' and v.end_time > now() then
    insert into public.notifications (user_id, title, body, link, sender)
    select user_id, 'Etkinlik iptal edildi', v.title, '/events', 'SKS Daire Başkanlığı'
    from public.event_registrations where event_id = v.id and status <> 'CANCELLED';
  end if;
  perform public._delete_reservations(array(select id from public.reservations where event_id = v.id));
  delete from public.event_feedback where event_id = v.id;
  delete from public.event_registrations where event_id = v.id;
  delete from public.event_reviews where event_id = v.id;
  delete from public.event_reports where event_id = v.id;
  update public.notifications set link = null where link = '/events/' || v.id;
  delete from public.events where id = v.id;
end;
$$;

-- Kaydı bağlı satırlarıyla kalıcı olarak siler. Dönen liste, depodan da kaldırılacak dosyalardır.
create function public.super_delete(p_type text, p_id bigint)
returns table (bucket text, path text) language plpgsql security definer set search_path = '' as $$
declare v_name text; ev public.events; cl public.clubs; v_ids bigint[];
begin
  if not public.is_super() then raise exception 'Yalnızca süper admin.'; end if;
  -- Depodan çıkmış ekipmanın zimmet kaydı silinirse stok eksik kalır
  if exists (select 1 from public.reservation_equipment q join public.reservations r on r.id = q.reservation_id
             where q.custody_status = 'DELIVERED'
               and p_id = case p_type when 'club' then r.club_id when 'event' then r.event_id when 'equipment' then q.equipment_id when 'reservation' then r.id end) then
    raise exception 'Teslim edilmiş ekipman var. Önce Salon ve zimmet ekranından iadesini alın.';
  end if;

  if p_type = 'club' then
    select * into cl from public.clubs where id = p_id for update;
    v_name := cl.name;
    return query
      select 'club-media'::text, m from (
        select public._media_path(u) as m from public.events e, unnest(e.gallery || e.poster_url) u where e.club_id = p_id
        union select public._media_path(a.image_url) from public.announcements a where a.club_id = p_id
        union select public._media_path(cl.logo_url)) f where m is not null
      union all select t.submission_bucket, t.submission_path from public.tasks t where t.club_id = p_id and t.submission_path is not null
      union all select 'club-documents'::text, cl.document_url where cl.document_url is not null;
    insert into public.notifications (user_id, title, body, link, sender)
    select u, 'Kulüp kaydı silindi', cl.name, '/clubs', 'SKS Daire Başkanlığı'
    from (select user_id as u from public.club_members where club_id = p_id and status = 'ACTIVE'
          union select unnest(array[cl.founder_id, cl.advisor_id])) x where u is not null and u is distinct from (select auth.uid());
    for ev in select * from public.events where club_id = p_id loop
      perform public._delete_event(ev);
    end loop;
    perform public._delete_reservations(array(select id from public.reservations where club_id = p_id));
    delete from public.tasks where club_id = p_id;
    delete from public.club_members where club_id = p_id;
    delete from public.club_invites where club_id = p_id;
    delete from public.committees where club_id = p_id;
    delete from public.club_comments where club_id = p_id;
    delete from public.sks_messages where club_id = p_id;
    delete from public.advisor_notes where club_id = p_id;
    delete from public.club_meetings where club_id = p_id;
    delete from public.announcements where club_id = p_id;
    delete from public.clubs where id = p_id;
    update public.notifications set link = null where link ~ ('(^/clubs/|[?&]k=)' || p_id || '(&|$)');

  elsif p_type = 'event' then
    select * into ev from public.events where id = p_id for update;
    v_name := ev.title;
    return query select 'club-media'::text, m from (select public._media_path(u) as m from unnest(ev.gallery || ev.poster_url) u) f where m is not null;
    if ev.id is not null then
      perform public._notify_club(ev.club_id, array['president','vice_president','committee_head'], 'Etkinlik kaydı silindi', ev.title,
        '/panel?k=' || ev.club_id || '&t=events', 'SKS Daire Başkanlığı');
      perform public._delete_event(ev);
    end if;

  elsif p_type = 'venue' then
    select name into v_name from public.venues where id = p_id for update;
    insert into public.notifications (user_id, title, body, link, sender)
    select distinct m.user_id, 'Salon rezervasyonunuz iptal edildi', v_name, '/reservations', 'SKS Daire Başkanlığı'
    from public.reservations r join public.club_members m on m.club_id = r.club_id and m.status = 'ACTIVE' and m.role in ('president','vice_president','committee_head')
    where r.venue_id = p_id and r.status <> 'REJECTED' and r.end_time > now();
    -- Ekipmanı da olan talep salonsuz kalır, yalnızca salon ayıran talep silinir. Etkinlikte salonun adı konum olarak durur.
    perform public._delete_reservations(array(select r.id from public.reservations r where r.venue_id = p_id
      and not exists (select 1 from public.reservation_equipment q where q.reservation_id = r.id)));
    update public.reservations set venue_id = null where venue_id = p_id;
    update public.events set venue_id = null where venue_id = p_id;
    delete from public.venues where id = p_id;

  elsif p_type = 'equipment' then
    select name into v_name from public.equipment where id = p_id for update;
    v_ids := array(select r.id from public.reservations r join public.reservation_equipment q on q.reservation_id = r.id
      where q.equipment_id = p_id and r.venue_id is null
        and not exists (select 1 from public.reservation_equipment q2 where q2.reservation_id = r.id and q2.equipment_id <> p_id));
    delete from public.reservation_equipment where equipment_id = p_id;
    perform public._delete_reservations(v_ids); -- salonu ve başka ekipmanı olmayan talep boş kalmasın
    delete from public.equipment where id = p_id;

  elsif p_type = 'reservation' then
    select coalesce(v.name, 'Yalnızca ekipman') || ' · ' || c.name || ' · ' || to_char(r.start_time at time zone 'Europe/Istanbul', 'DD.MM.YYYY HH24:MI') into v_name
      from public.reservations r join public.clubs c on c.id = r.club_id left join public.venues v on v.id = r.venue_id where r.id = p_id for update of r;
    insert into public.notifications (user_id, title, body, link, sender)
    select distinct m.user_id, 'Rezervasyonunuz silindi', v_name, '/reservations', 'SKS Daire Başkanlığı'
    from public.reservations r join public.club_members m on m.club_id = r.club_id and m.status = 'ACTIVE' and m.role in ('president','vice_president','committee_head')
    where r.id = p_id and r.status <> 'REJECTED' and r.end_time > now();
    -- Etkinlik salonu artık tutmaz; konum yazısı kalır
    update public.events e set venue_id = null from public.reservations r where r.id = p_id and e.id = r.event_id and e.venue_id = r.venue_id;
    perform public._delete_reservations(array[p_id]);

  elsif p_type = 'announcement' then
    select title into v_name from public.announcements where id = p_id for update;
    return query select 'club-media'::text, m from (select public._media_path(a.image_url) as m from public.announcements a where a.id = p_id) f where m is not null;
    update public.notifications set link = null where link = '/announcements?d=' || p_id;
    delete from public.announcements where id = p_id;
  end if;

  if v_name is null then raise exception 'Kayıt bulunamadı. Sayfayı yenileyin.'; end if;
  perform public._log(p_type || '_delete', p_type, p_id::text, v_name);
end;
$$;

-- Katılım belgesi ayrıca saklanmaz: yoklaması alınmış kayıt, belge demektir. Belge vermek ve geri almak bu alanı değiştirir.
create function public.super_certificates(p_event_id bigint)
returns table (reg_id bigint, full_name text, student_no text, attended boolean, code text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_super() then raise exception 'Yalnızca süper admin.'; end if;
  return query select r.id, p.full_name, p.student_no, r.attended, case when r.attended then public._cert_code(r.id) end
    from public.event_registrations r join public.profiles p on p.id = r.user_id
    where r.event_id = p_event_id and r.status = 'CONFIRMED' order by public._fold(p.full_name), r.id;
end;
$$;

create function public.super_set_attendance(p_reg bigint, p_attended boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if not public.is_super() then raise exception 'Yalnızca süper admin.'; end if;
  select g.id, g.event_id, e.title, p.full_name into r
    from public.event_registrations g join public.events e on e.id = g.event_id join public.profiles p on p.id = g.user_id
    where g.id = p_reg and g.status = 'CONFIRMED' and e.status = 'APPROVED' and e.end_time <= now() for update of g;
  if r.id is null then raise exception 'Katılım belgesi yalnızca biten etkinliğin kesin kayıtlı katılımcısına verilir.'; end if;
  update public.event_registrations set attended = p_attended, attended_at = case when p_attended then coalesce(attended_at, now()) end where id = r.id;
  perform public._log(case when p_attended then 'certificate_issue' else 'certificate_revoke' end, 'event', r.event_id::text, r.full_name || ' · ' || r.title);
end;
$$;

-- Site görünümü: {ayar: değer} yazar, null değer varsayılana döndürür. "text:" ile başlayan ayar, arayüz metninin dillere göre yenisidir.
-- Değer her sayfada kullanıldığı için biçimi burada denetlenir. Dönen liste, artık kullanılmayan ve depodan kaldırılacak görsellerdir.
create function public.super_save_site(p jsonb)
returns table (bucket text, path text) language plpgsql security definer set search_path = '' as $$
declare
  r record; v text; v_ok boolean; v_old text[]; v_names text;
  v_image constant text := '^(/images/[a-z0-9_-]+\.(jpg|png)|https?://[^\s"''<>\\]+/storage/v1/object/public/club-media/[^\s"''<>\\]+)$';
begin
  if not public.is_super() then raise exception 'Yalnızca süper admin.'; end if;
  if jsonb_typeof(p) is distinct from 'object' then raise exception 'Geçersiz site ayarı: %', coalesce(p::text, 'boş'); end if;
  v_old := array(select distinct public._media_path(x #>> '{}') from public.site_settings s, jsonb_path_query(s.value, '$.**') x
                 where p ? s.key and jsonb_typeof(x) = 'string');
  for r in select e.key, e.value, jsonb_typeof(e.value) as kind from jsonb_each(p) e loop
    if r.kind = 'null' then
      delete from public.site_settings where key = r.key;
      continue;
    end if;
    v := r.value #>> '{}';
    v_ok := case
      when r.key ~ '^image_[a-z_]{1,30}$' then r.kind = 'string' and v ~ v_image
      when r.key ~ '^link_[a-z_]{1,30}$' then r.kind = 'string' and length(v) <= 500 and v ~ '^https://[^\s"''<>\\]{3,}$'
      when r.key = 'email' then r.kind = 'string' and v ~ '^[^@\s"''<>]{1,100}@[^@\s"''<>]{1,100}\.[a-z]{2,}$'
      when r.key = 'phone' then r.kind = 'string' and v ~ '^[0-9+() ]{7,25}$'
      when r.key = 'address' then r.kind = 'string' and length(trim(v)) between 5 and 300
      when r.key = 'photos' then case when r.kind = 'array' then jsonb_array_length(r.value) <= 12 and not exists (
        select 1 from jsonb_array_elements(r.value) x where coalesce(x->>'src', '') !~ v_image or length(trim(coalesce(x->>'alt', ''))) not between 3 and 200) end
      when r.key ~ '^list_[a-z_]{1,30}$' then case when r.kind = 'array' then jsonb_array_length(r.value) between 1 and 60 and not exists (
        select 1 from jsonb_array_elements(r.value) x where jsonb_typeof(x) <> 'string' or length(trim(x #>> '{}')) not between 2 and 120) end
      when r.key like 'text:_%' and length(r.key) <= 1000 then case when r.kind = 'object' then r.value <> '{}'::jsonb and not exists (
        select 1 from jsonb_each(r.value) x where x.key not in ('tr','az','en','ru') or jsonb_typeof(x.value) <> 'string'
          or length(trim(x.value #>> '{}')) not between 1 and 3000) end
    end;
    if v_ok is not true then raise exception 'Geçersiz site ayarı: %', left(r.key, 80); end if;
    insert into public.site_settings (key, value) values (r.key, r.value)
    on conflict (key) do update set value = excluded.value, updated_at = now();
  end loop;
  select string_agg(left(regexp_replace(e.key, '^text:', ''), 120) || case when e.value = 'null'::jsonb then ' (varsayılan)' else '' end, ', ' order by e.key)
    into v_names from jsonb_each(p) e;
  if v_names is not null then perform public._log('site_edit', 'site', null, v_names); end if;
  return query select 'club-media'::text, o from unnest(v_old) o
    where o is not null and not exists (select 1 from public.site_settings s where position(o in s.value::text) > 0);
end;
$$;

-- =====================================================================
-- 6. YETKİLER — yazma doğrudan verilmez; RPC'ler açıkça listelenir
-- =====================================================================
grant usage on schema public to anon, authenticated;

do $$ declare t text; r record;
begin
  foreach t in array array['profiles','clubs','committees','club_members','events','event_registrations','event_feedback',
    'club_comments','venues','equipment','reservations','reservation_equipment','audit_log','announcements',
    'notifications','tasks','sks_messages','club_invites','advisor_notes','event_reviews','push_subscriptions',
    'reservation_reviews','event_reports','club_meetings','site_settings','public_profiles','event_stats','reservation_board'] loop
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
  foreach t in array array['clubs','committees','club_members','events','event_feedback','club_comments',
    'announcements','site_settings','public_profiles','event_stats'] loop
    execute format('grant select on public.%I to anon', t);
  end loop;
  -- Fonksiyonlar PostgreSQL'de varsayılan olarak herkese açıktır; önce kapat
  for r in select p.oid::regprocedure::text as sig, p.proname as fn from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f'
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') loop
    if r.fn like '\_%' or r.fn = 'handle_new_user' then -- iç fonksiyonlar
      execute format('revoke execute on function %s from public, anon, authenticated', r.sig);
    elsif r.fn in ('is_sks','my_club_role','can_manage_club','is_club_staff','is_club_lead','is_advisor_of','can_read_document','verify_certificate') then
      execute format('grant execute on function %s to anon, authenticated', r.sig); -- RLS politikaları çağırır; belge doğrulama herkese açıktır
    elsif r.fn in ('create_my_profile','mark_notifications_read','save_club_application','advisor_review_club','sks_review_club',
      'sks_create_club','sks_set_club_status','sks_set_role','update_club','save_event','advisor_review_event','sks_review_event',
      'rsvp_event','cancel_rsvp','start_attendance','verify_attendance','submit_feedback','post_club_comment','hide_club_comment',
      'post_announcement','apply_membership','review_membership','leave_club','add_club_member','remove_member',
      'transfer_presidency','save_committee','delete_committee','club_roster','event_roster','save_task','set_task_status',
      'submit_task','send_sks_message','reply_sks_message','advisor_notify','request_reservation','sks_review_reservation',
      'set_equipment_custody','can_use_reservations','mark_notification_read','cancel_event_request','set_event_gallery','hide_feedback','cancel_invite',
      'delete_task','save_venue','save_equipment','equipment_availability','close_my_account','save_push_subscription',
      'delete_push_subscription','send_test_notification','take_push_queue','drop_push_endpoint','mark_sks_message_read',
      'tick','save_event_report','review_event_report','event_certificate','cancel_approved_event','sks_set_officers','save_meeting','delete_meeting',
      'sks_users','sks_set_account','is_super','super_prepare_account','super_save_user','super_password_reset','super_delete_user','super_save_club',
      'super_save_event','super_save_announcement','super_set_video','super_delete','super_certificates','super_set_attendance','super_save_site') then
      execute format('revoke execute on function %s from public, anon', r.sig);
      execute format('grant execute on function %s to authenticated', r.sig);
    end if;
  end loop;
end $$;

-- =====================================================================
-- 7. SATIR GÜVENLİĞİ (RLS) — okuma politikaları
-- =====================================================================
do $$ declare t text; r record;
begin
  foreach t in array array['profiles','clubs','committees','club_members','events','event_registrations','event_feedback',
    'club_comments','venues','equipment','reservations','reservation_equipment','audit_log','announcements',
    'notifications','tasks','sks_messages','club_invites','advisor_notes','event_reviews','push_subscriptions',
    'reservation_reviews','event_reports','club_meetings','site_settings'] loop
    execute format('alter table public.%I enable row level security', t);
    for r in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', r.policyname, t);
    end loop;
  end loop;
end $$;

create policy profiles_self on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy site_read on public.site_settings for select to anon, authenticated using (true);

-- Başvuru aşamasındaki kulüpler ve belgeleri herkese açık değildir
create policy clubs_read on public.clubs for select to anon, authenticated using (
  status = 'ACTIVE' or advisor_id = (select auth.uid()) or (select public.is_sks())
  or case when status = 'CLOSED' then public.is_club_lead(id) else founder_id = (select auth.uid()) end); -- kapatma gerekçesi yalnızca yönetime
create policy committees_read on public.committees for select to anon, authenticated using (true);
create policy members_read on public.club_members for select to anon, authenticated using (
  status = 'ACTIVE' or user_id = (select auth.uid()) or (select public.is_sks()) or public.is_club_lead(club_id));
create policy venues_read on public.venues for select to authenticated using ((select public.can_use_reservations()));
create policy equipment_read on public.equipment for select to authenticated using ((select public.can_use_reservations()));
create policy feedback_read on public.event_feedback for select to anon, authenticated using (
  not hidden or (select public.is_sks()) or user_id = (select auth.uid()));
create policy announcements_read on public.announcements for select to anon, authenticated using (
  expires_at is null or expires_at >= current_date or (select public.is_sks()));
create policy invites_read on public.club_invites for select to authenticated using (
  public.is_club_staff(club_id) or public.is_advisor_of(club_id));
create policy advisor_notes_read on public.advisor_notes for select to authenticated using (
  (select public.is_sks()) or public.is_advisor_of(club_id));
-- Onay notu ile ret ve revizyon gerekçesini yalnızca SKS, akademik danışman, kulüp başkanı ve başkan yardımcısı okur
create policy event_reviews_read on public.event_reviews for select to authenticated using (
  exists (select 1 from public.events e where e.id = event_id and (public.is_club_lead(e.club_id) or public.is_advisor_of(e.club_id))));
create policy reservation_reviews_read on public.reservation_reviews for select to authenticated using (
  exists (select 1 from public.reservations r where r.id = reservation_id and (public.is_club_lead(r.club_id) or public.is_advisor_of(r.club_id))));
create policy event_reports_read on public.event_reports for select to authenticated using (
  exists (select 1 from public.events e where e.id = event_id and (public.is_club_lead(e.club_id) or public.is_advisor_of(e.club_id))));
create policy meetings_read on public.club_meetings for select to authenticated using (
  public.is_club_staff(club_id) or public.is_advisor_of(club_id));
create policy push_own on public.push_subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy events_read on public.events for select to anon, authenticated using (
  status = 'APPROVED' or (status = 'CANCELLED' and approved_at is not null) or -- yayındayken iptal edilen etkinlik iptal olarak görünür
   public.is_club_staff(club_id) or public.is_advisor_of(club_id));
create policy comments_read on public.club_comments for select to anon, authenticated using (
  not hidden or (select public.is_sks()) or coalesce(public.my_club_role(club_id) = 'president', false));
create policy reg_read on public.event_registrations for select to authenticated using (
  user_id = (select auth.uid()) or (select public.is_sks())
  or exists (select 1 from public.events e where e.id = event_id
             and (public.can_manage_club(e.club_id) or public.is_advisor_of(e.club_id))));
create policy reservations_read on public.reservations for select to authenticated using (
  public.can_manage_club(club_id) or public.is_advisor_of(club_id));
create policy reseq_read on public.reservation_equipment for select to authenticated using (
  exists (select 1 from public.reservations r where r.id = reservation_id));
create policy audit_read on public.audit_log for select to authenticated using ((select public.is_sks()));
create policy notif_read on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy tasks_read on public.tasks for select to authenticated using (
  public.is_club_staff(club_id) or public.is_advisor_of(club_id));
create policy messages_read on public.sks_messages for select to authenticated using (
  public.is_club_lead(club_id) or public.is_advisor_of(club_id));

-- =====================================================================
-- 8. DEPOLAMA (SRS 2.4: afiş 5 MB JPEG/PNG/WEBP — tüzük 15 MB PDF)
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('club-media', 'club-media', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('club-documents', 'club-documents', false, 15728640, array['application/pdf']),
  ('task-files', 'task-files', false, 10485760, array['application/pdf','image/jpeg','image/png','image/webp','application/zip',
    'application/x-zip-compressed','application/vnd.rar','text/plain','text/csv','application/msword','application/vnd.ms-excel','application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists club_media_read on storage.objects;
create policy club_media_read on storage.objects for select to anon, authenticated using (bucket_id = 'club-media');
drop policy if exists club_media_write on storage.objects;
drop policy if exists club_files_write on storage.objects;
create policy club_files_write on storage.objects for insert to authenticated with check (
  bucket_id in ('club-media', 'club-documents', 'task-files') and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists club_documents_read on storage.objects;
create policy club_documents_read on storage.objects for select to authenticated using (
  bucket_id in ('club-documents', 'task-files')
  and ((storage.foldername(name))[1] = (select auth.uid())::text or public.can_read_document(name)));
-- Silinen kulübün, etkinliğin veya duyurunun dosyalarını yalnızca süper admin kaldırır
drop policy if exists super_files_delete on storage.objects;
create policy super_files_delete on storage.objects for delete to authenticated using (
  bucket_id in ('club-media', 'club-documents', 'task-files') and (select public.is_super()));

-- Canlı güncelleme: RLS aynen geçerlidir, herkes yalnızca okuyabildiği satırın değişimini alır
do $$ declare t text; begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['notifications','event_registrations','reservations','tasks',
      'events','event_reviews','sks_messages','clubs','club_members','committees','announcements',
      'reservation_reviews','event_reports','club_meetings'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

commit;

-- PostgREST şema önbelleğini yenile
notify pgrst, 'reload schema';
