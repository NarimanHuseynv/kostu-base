-- =====================================================================
-- KOSTÜ BASE: Örnek / Demo Verisi
--
-- KULLANIM
--   1. Bu dosyayı seed_data.sql adıyla kopyalayın (o dosya git'e eklenmez).
--   2. İlk satırlardaki "demo_sifre" değerine kendi seçtiğiniz şifreyi yazın
--      (en az 8 karakter). Yazmadan çalıştırırsanız hiçbir şey eklenmez.
--   3. supabase_schema.sql'den SONRA Supabase > SQL Editor'da çalıştırın.
-- Yeniden çalıştırılabilir: hiçbir kayıt silinmez; var olan hesap, kulüp, üyelik
-- ve duyurular değişmez. Yalnızca demo etkinliklerinin ve salon kayıtlarının
-- tarihleri bugüne göre yenilenir; böylece "şu an canlı" etkinlikte QR yoklama
-- her zaman denenebilir.
--
-- DEMO HESAPLARI. Girişte e-posta veya öğrenci numarası yazılır; şifre sizindir.
--   SKS yetkilisi ............ sks@kocaelisaglik.edu.tr
--   Akademik danışman ........ leventsoylu@kocaelisaglik.edu.tr
--   Kulüp başkanı ............ 990502001
--   Başkan yardımcısı ........ 990502002
--   Komite başkanı ........... 990502003
--   Komite üyesi ............. 990502004
--   Öğrenci .................. 990000001
--   Yedekler: test@kocaelisaglik.edu.tr (SKS), selinkarahan@ ve denizaydin@
--   (danışman), 990502011-990502014 (öteki kulüplerin başkanları), 990502005
--   (öğrenci).
--   Süper admin burada yoktur: kendi hesabınızı README'deki "İlk süper admin"
--   adımıyla yapın.
--
-- UYARI: Bu hesaplar yalnızca deneme içindir. Site herkese açılmadan önce
-- kapatın veya şifrelerini değiştirin.
--
-- GERÇEK VERİ: 95011-95016 numaralı kulüpler ile kaynağı yazılı duyurular
-- kocaelisaglik.edu.tr'den (Aralık 2026) kısaltılıp yeniden yazılmıştır; kişi adı
-- ve kişisel e-posta alınmamıştır (KVKK). Öteki kulüp, etkinlik ve kişiler kurgudur.
-- =====================================================================

begin;

select set_config('kostu.demo_sifre', 'BURAYA_SIFRE_YAZIN', true); -- demo hesaplarının ortak şifresi

do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'clubs' and column_name = 'video_youtube') then
    raise exception 'Önce güncel supabase_schema.sql dosyasını çalıştırın; bu dosya onun tablolarını kullanır.';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 1. KULLANICILAR
-- ---------------------------------------------------------------------
drop function if exists public._seed_user(uuid, text, text, jsonb);
-- Hesabı bu çalıştırmada açtıysa true döner
create function public._seed_user(p_id uuid, p_email text, p_password text, p_meta jsonb)
returns boolean language plpgsql security definer set search_path = extensions, public as $$
begin
  -- Aynı öğrenci numarası diğer kurumsal alan adıyla kayıtlıysa da atla: student_no benzersizdir,
  -- yoksa tek çakışma bütün demo yüklemesini geri alır.
  if exists (select 1 from auth.users where lower(email) = lower(p_email))
     or exists (select 1 from public.profiles where student_no = split_part(p_email, '@', 1)) then
    raise notice '% zaten kayıtlı; parolası değiştirilmedi.', p_email;
    return false;
  end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', lower(p_email),
    crypt(p_password, gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}',
    p_meta, now(), now(), '', '', '', '')
  on conflict (id) do nothing;
  insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), p_id::text, p_id,
    jsonb_build_object('sub', p_id::text, 'email', lower(p_email), 'email_verified', true), 'email', now(), now(), now())
  on conflict (provider, provider_id) do nothing;
  return true;
end;
$$;

-- E-postadan gerçek kullanıcı kimliği (hesap önceden varsa onun id'si)
create or replace function public._u(p_local text) returns uuid language sql stable set search_path = '' as $$
  select id from public.profiles where email in (p_local || '@kocaelisaglik.edu.tr', p_local || '@ogrenci.kocaelisaglik.edu.tr')
  order by email limit 1;
$$;

-- Bugünden p_day gün sonrası, Türkiye saatiyle p_time; hafta sonu pazartesiye kayar
create or replace function public._at(p_day integer, p_time interval) returns timestamptz language sql stable set search_path = '' as $$
  select (d + case extract(isodow from d) when 6 then interval '2 days' when 7 then interval '1 day' else interval '0' end + p_time) at time zone 'Europe/Istanbul'
  from (select date_trunc('day', now() at time zone 'Europe/Istanbul') + make_interval(days => p_day) as d) x;
$$;

-- Geçici tablo bilinçli olarak yok: SQL Editor'ün "RLS etkinleştir" seçeneği sona tablo komutu
-- ekler ve commit ile silinen tabloda "relation does not exist" hatası verir.
do $people$
declare s record; v_new boolean; v_pass text := current_setting('kostu.demo_sifre');
begin
  if v_pass like 'BURAYA%' or length(v_pass) < 8 then
    raise exception 'Önce dosyanın başındaki demo_sifre değerine en az 8 karakterlik kendi şifrenizi yazın.';
  end if;
  for s in select * from (values
  ('11111111-1111-1111-1111-111111111111','sks@kocaelisaglik.edu.tr','SKS Daire Başkanlığı',null,null,'Sağlık, Kültür ve Spor',null,'sks_admin','amber'),
  ('11111111-1111-1111-1111-111111111112','test@kocaelisaglik.edu.tr','Test Ekibi',null,null,'Sağlık, Kültür ve Spor',null,'sks_admin','amber'),
  ('22222222-2222-2222-2222-222222222222','leventsoylu@kocaelisaglik.edu.tr','Dr. Öğr. Üyesi Levent Soylu',null,'Mühendislik ve Doğa Bilimleri Fakültesi','Yazılım Mühendisliği',null,'academic_advisor','sky'),
  ('22222222-2222-2222-2222-222222222223','selinkarahan@kocaelisaglik.edu.tr','Dr. Öğr. Üyesi Selin Karahan',null,'Mühendislik ve Doğa Bilimleri Fakültesi','Bilgisayar Mühendisliği',null,'academic_advisor','violet'),
  ('22222222-2222-2222-2222-222222222224','denizaydin@kocaelisaglik.edu.tr','Prof. Dr. Deniz Aydın',null,'Sağlık Bilimleri Fakültesi','Fizyoterapi ve Rehabilitasyon',null,'academic_advisor','teal'),
  ('33333333-3333-3333-3333-333333333333','990502001@ogrenci.kocaelisaglik.edu.tr','Kerem Yılmaz','990502001','Mühendislik ve Doğa Bilimleri Fakültesi','Bilgisayar Mühendisliği','3','student','emerald'),
  ('33333333-3333-3333-3333-333333333334','990502002@ogrenci.kocaelisaglik.edu.tr','Zeynep Demir','990502002','Mühendislik ve Doğa Bilimleri Fakültesi','Yazılım Mühendisliği','3','student','rose'),
  ('44444444-4444-4444-4444-444444444444','990502003@ogrenci.kocaelisaglik.edu.tr','Arda Kaya','990502003','Mühendislik ve Doğa Bilimleri Fakültesi','Elektrik-Elektronik Mühendisliği','3','student','violet'),
  ('55555555-5555-5555-5555-555555555555','990502004@ogrenci.kocaelisaglik.edu.tr','Elif Şahin','990502004','Mühendislik ve Doğa Bilimleri Fakültesi','Yazılım Mühendisliği','2','student','sky'),
  ('66666666-6666-6666-6666-666666666666','990502005@ogrenci.kocaelisaglik.edu.tr','Ada Yurt','990502005','Mühendislik ve Doğa Bilimleri Fakültesi','Yazılım Mühendisliği','4','student','teal'),
  ('77777777-7777-7777-7777-777777777771','990502011@ogrenci.kocaelisaglik.edu.tr','Kaan Polat','990502011','Mühendislik ve Doğa Bilimleri Fakültesi','Yapay Zekâ Mühendisliği','3','student','amber'),
  ('77777777-7777-7777-7777-777777777772','990502012@ogrenci.kocaelisaglik.edu.tr','Alp Ersoy','990502012','Mühendislik ve Doğa Bilimleri Fakültesi','Elektrik-Elektronik Mühendisliği','4','student','emerald'),
  ('77777777-7777-7777-7777-777777777773','990502013@ogrenci.kocaelisaglik.edu.tr','Sinan Karaca','990502013','Eczacılık Fakültesi','Eczacılık','3','student','rose'),
  ('77777777-7777-7777-7777-777777777774','990502014@ogrenci.kocaelisaglik.edu.tr','Selinay Erdem','990502014','Sağlık Bilimleri Fakültesi','Fizyoterapi ve Rehabilitasyon','2','student','violet'),
  ('88888888-8888-4888-8888-000000000001','990000001@ogrenci.kocaelisaglik.edu.tr','Ece Arslan','990000001','Sosyal ve Beşeri Bilimler Fakültesi','Psikoloji','2','student','sky')
  ) v(id, email, name, no, faculty, dept, cls, role, color)
  loop
    v_new := public._seed_user(s.id::uuid, s.email, v_pass, jsonb_strip_nulls(jsonb_build_object(
      'full_name', s.name, 'student_no', s.no, 'faculty', s.faculty, 'department', s.dept, 'class_level', s.cls)));
    -- Profili kayıt tetikleyicisi oluşturur. Burada yalnızca boş alanlar dolar; rol, hâlâ öğrenciyse ve SKS elle değiştirmediyse atanır
    update public.profiles p set faculty = coalesce(p.faculty, s.faculty), department = coalesce(p.department, s.dept),
      class_level = coalesce(p.class_level, s.cls), student_no = coalesce(p.student_no,
        case when not exists (select 1 from public.profiles q where q.student_no = s.no) then s.no end),
      global_role = case when p.global_role = 'student' and not exists (select 1 from public.audit_log a where a.action like 'role_set:%' and a.target_id = p.id::text)
        then s.role::public.global_role else p.global_role end,
      avatar_color = case when v_new then s.color else p.avatar_color end
    where p.id = (select q.id from public.profiles q where q.email = s.email or q.student_no = s.no order by q.email = s.email desc limit 1);
  end loop;

  -- Üye, katılımcı ve istatistik ekranları için 39 örnek öğrenci. Adlar kurgudur; numaralar gerçek numaralarla
  -- çakışmasın diye 99 ile başlar. Şifreleri rastgeledir ve hiçbir yerde yazmaz: bu hesaplarla giriş yapılamaz.
  for s in select 990000001 + n as no, name, 1 + n % 4 as cls,
      case when n < 19 then 'Mühendislik ve Doğa Bilimleri Fakültesi' when n < 24 then 'Sosyal ve Beşeri Bilimler Fakültesi'
           when n < 31 then 'Eczacılık Fakültesi' when n < 37 then 'Sağlık Bilimleri Fakültesi'
           when n = 37 then 'Diş Hekimliği Fakültesi' when n = 38 then 'Avrupa Meslek Yüksekokulu' else 'Gebze OSB Meslek Yüksekokulu' end as faculty,
      case when n < 19 then (array['Bilgisayar Mühendisliği','Yazılım Mühendisliği'])[1 + n % 2]
           when n < 24 then (array['İşletme','Psikoloji','Uluslararası Ticaret ve Finansman'])[1 + n % 3]
           when n < 31 then (array['Eczacılık','Eczacılık (İngilizce)'])[1 + n % 2]
           when n < 37 then (array['Fizyoterapi ve Rehabilitasyon','Hemşirelik','Ebelik'])[1 + n % 3]
           when n = 37 then 'Diş Hekimliği' when n = 38 then 'İlk ve Acil Yardım' else 'Makine' end as dept,
      (array['emerald','sky','violet','rose','amber','teal'])[1 + n % 6] as color
    from unnest(array['Mert Aksoy','Buse Çetin','Emre Doğan','İrem Koç','Onur Taş','Melis Güneş','Burak Acar','Derya Uslu','Cem Özkan','Nazlı Bulut',
      'Tolga Er','Ceren Yıldız','Barış Tekin','Gizem Sarı','Umut Kılıç','Pelin Aktaş','Eren Güler','Sude Korkmaz','Kadir Işık','Dilara Öz',
      'Yiğit Şen','Aslı Toprak','Halil Duman','Beren Çakır','Oğuz Kurt','Yağmur Avcı','Furkan Balcı','Seda Ateş','Tuna Erdem','İpek Yavuz',
      'Serkan Boz','Defne Uçar','Batuhan Keskin','Rana Tunç','Alper Sezer','Nehir Akın','Volkan Bayrak','Esra Dinç','Kuzey Oral']) with ordinality u(name, n)
  loop
    if public._seed_user(('88888888-8888-4888-8888-' || lpad((s.no - 990000000)::text, 12, '0'))::uuid, s.no || '@ogrenci.kocaelisaglik.edu.tr', gen_random_uuid()::text,
      jsonb_build_object('full_name', s.name, 'student_no', s.no::text, 'faculty', s.faculty, 'department', s.dept, 'class_level', s.cls::text)) then
      update public.profiles set avatar_color = s.color where student_no = s.no::text;
    end if;
  end loop;
end $people$;

-- ---------------------------------------------------------------------
-- 2. MEKÂNLAR & DEMİRBAŞLAR
-- ---------------------------------------------------------------------
insert into public.venues (name, kind, capacity) values
  ('Merkez Konferans Salonu','Salon',320), ('Mühendislik Binası Amfi 2','Amfi',150),
  ('Sağlık Bilimleri Konferans Salonu','Salon',180), ('Ana Bina Fuaye Stant Alanı','Stant',60),
  ('Açık Alan Stant Bölgesi','Stant',100)
on conflict (name) do nothing;

insert into public.equipment (name, total_qty, available_qty) values
  ('Telsiz Mikrofon',8,8), ('Seyyar Ses Sistemi',3,3), ('Projektör',5,5), ('Roll-up Stand',10,10), ('Stant Masası',12,12)
on conflict (name) do nothing;

-- ---------------------------------------------------------------------
-- 3. KOSTÜ KULÜPLERİ (id'ler demo için 9001+; gerçek kayıtlarla çakışmaz)
-- ---------------------------------------------------------------------
insert into public.clubs (id, name, slug, category, faculty, description, vision, logo_emoji, logo_url, founder_id, president_id,
  advisor_id, advisor_name, founded_on, status)
select v.id, v.name, public._slug(v.name), v.cat, v.fac, v.descr, v.vis, v.emoji, v.logo, public._u(v.pres),
  case when v.st = 'ACTIVE' then public._u(v.pres) end, public._u(v.adv),
  (select full_name from public.profiles where id = public._u(v.adv)), v.f::date, v.st
from (values
  (9001,'KOSTÜ Yazılım ve Yapay Zekâ Kulübü','Teknoloji','Mühendislik ve Doğa Bilimleri Fakültesi',
   'Yazılım geliştirme, yapay zekâ ve açık kaynak projeleriyle öğrencileri buluşturan teknoloji kulübü.',
   'Kampüste üreten, paylaşan ve sektöre hazır bir yazılım topluluğu oluşturmak.','🤖','/images/clubs/yazilim.svg','990502001','leventsoylu','2022-10-15','ACTIVE'),
  (9002,'Yapay Zekâ ve Veri Bilimi Kulübü','Bilim','Mühendislik ve Doğa Bilimleri Fakültesi',
   'Makine öğrenmesi, veri görselleştirme ve sağlık verisi analizi üzerine çalışan kulüp.',
   'Veriye dayalı düşünmeyi kampüste yaygınlaştırmak.','📊','/images/clubs/veri.svg','990502011','selinkarahan','2023-03-01','ACTIVE'),
  (9003,'Robotik ve Otomasyon Kulübü','Teknoloji','Mühendislik ve Doğa Bilimleri Fakültesi',
   'Gömülü sistemler, robotik yarışmalar ve endüstriyel otomasyon projeleri.',
   'Ulusal robotik yarışmalarında KOSTÜ''yü temsil etmek.','🦾','/images/clubs/robotik.svg','990502012','leventsoylu','2023-04-10','ACTIVE'),
  (9004,'Eczacılık Kulübü','Sağlık','Eczacılık Fakültesi',
   'Akılcı ilaç kullanımı, dermokozmetik ve toplum sağlığı etkinlikleri düzenler.',
   'Eczacılık öğrencilerini meslekle ve toplumla erken buluşturmak.','💊','/images/clubs/eczacilik.svg','990502013','denizaydin','2022-11-20','ACTIVE'),
  (9005,'Fizyoterapi ve Rehabilitasyon Kulübü','Sağlık','Sağlık Bilimleri Fakültesi',
   'Hareket, ergonomi ve rehabilitasyon alanında uygulamalı atölyeler yürütür.',
   'Sağlıklı hareket kültürünü kampüse taşımak.','🏃','/images/clubs/fizyoterapi.svg','990502014','denizaydin','2023-02-14','ACTIVE'),
  (9006,'Kültür, Sanat ve Topluluk Kulübü','Kültür & Sanat','Sosyal ve Beşeri Bilimler Fakültesi',
   'Tiyatro, müzik, sinema ve sosyal sorumluluk etkinlikleri.','Kampüste sanatı ve dayanışmayı yaygınlaştırmak.','🎭',null,'990502005','leventsoylu',null,'PENDING_SKS')
) v(id,name,cat,fac,descr,vis,emoji,logo,pres,adv,f,st)
on conflict do nothing;

-- Resmî sitede adı geçen öğrenci kulüpleri. Başkan ve danışmanı SKS, "Yönetim > Kulüpler > Görevliler" ekranından atar.
-- Sitedeki "KOSTÜ Eczacılık Kulübü" yukarıdaki 9004'tür. Kulüplerin ortak e-postası yayımlanmadığı için SKS adresi yazıldı.
insert into public.clubs (id, name, slug, category, faculty, description, logo_emoji, logo_url, contact_email, socials, activity_areas, status)
select v.id, v.name, public._slug(v.name), v.cat, v.fac, v.descr, v.emoji, '/images/clubs/' || v.logo || '.svg', 'sks@kocaelisaglik.edu.tr',
  jsonb_build_object('instagram', 'https://www.instagram.com/kocaelisaglik.t.uni/', 'website', 'https://kocaelisaglik.edu.tr' || v.page), v.areas, 'ACTIVE'
from (values
  (95011,'Teknofest Kulübü','Teknoloji','Mühendislik ve Doğa Bilimleri Fakültesi',
   'Mühendislik ve Doğa Bilimleri Fakültesi bünyesindeki teknoloji kulübü. Aralık 2026''da KOSTÜ''nün ev sahipliğindeki Millî Teknoloji Zirvesi''ni Kocaeli Üniversitesi TEKNOFEST kulübüyle birlikte düzenledi.',
   '🚀','teknofest','/birimler/muhendislik-ve-doga-bilimleri-fakultesi/ogrenci-kulupleri',array['Teknoloji projeleri','İnsansız araçlar','Savunma sanayisi']),
  (95012,'IEEE Kulübü','Teknoloji','Mühendislik ve Doğa Bilimleri Fakültesi',
   'Uluslararası mühendislik kuruluşu IEEE''nin KOSTÜ''deki öğrenci kulübü. Aralık 2026''daki SiberFest''26 siber güvenlik yarışmasının paydaşlarındandır.',
   '⚡','ieee','/birimler/muhendislik-ve-doga-bilimleri-fakultesi/ogrenci-kulupleri',array['Bilgisayar ağları','Siber güvenlik']),
  (95013,'Bilgisayar Kulübü','Teknoloji','Mühendislik ve Doğa Bilimleri Fakültesi',
   'Mühendislik ve Doğa Bilimleri Fakültesi bünyesinde, bilgisayar ve yazılımla ilgilenen öğrencilerin kulübü.',
   '💻','bilgisayar','/birimler/muhendislik-ve-doga-bilimleri-fakultesi/ogrenci-kulupleri',array['Bilgisayar','Yazılım']),
  (95014,'Genç İVEK Kulübü','Sağlık','Eczacılık Fakültesi',
   'İVEK Vakfı''na bağlı öğrenci kulübü. Sağlık ve teknoloji okuyan öğrenciler için seminer, atölye, zirve ve sosyal sorumluluk projeleri hazırlar.',
   '🧪','genc-ivek','/birimler/eczacilik-fakultesi/ogrenci-kulupleri',array['Seminer ve zirve','Atölye','Sosyal sorumluluk']),
  (95015,'KOSTÜ TEBGK','Sağlık','Eczacılık Fakültesi',
   'Eczacılık Fakültesi''nden seçilen öğrenci delegelerinin Türk Eczacıları Birliği çatısı altındaki topluluğu. Öğrenci temsili, eğitim ve sosyal sorumluluk çalışmaları yürütür.',
   '🤝','tebgk','/birimler/eczacilik-fakultesi/ogrenci-kulupleri',array['Öğrenci temsili','Bilimsel etkinlik','Sosyal sorumluluk']),
  (95016,'Dental İnovasyon ve Teknoloji Kulübü (KOSDİTEK)','Sağlık','Diş Hekimliği Fakültesi',
   'Diş Hekimliği Fakültesi''nin inovasyon ve teknoloji kulübü. İlk saha projesinde çocuklara ağız ve diş sağlığı eğitimi verdi, üç boyutlu yazıcıyla diş macunu sıkma aparatları üretti.',
   '🦷','kosditek','/haberler/dis-hekimligi-fakultemizden-teknoloji-destekli-sosyal-sorumluluk-projesi',array['Dijital diş hekimliği','3B üretim','Koruyucu ağız sağlığı'])
) v(id,name,cat,fac,descr,emoji,logo,page,areas)
on conflict do nothing;

-- Demo kulüplerinin boş iletişim ve faaliyet alanları; başkanın yazdığı bilgi korunur
update public.clubs c set contact_email = coalesce(c.contact_email, 'sks@kocaelisaglik.edu.tr'),
  socials = case when c.socials = '{}'::jsonb then jsonb_build_object('instagram', 'https://www.instagram.com/kocaelisaglik.t.uni/') else c.socials end,
  activity_areas = case when c.activity_areas = '{}' then v.areas else c.activity_areas end
from (values (9001,array['Yazılım geliştirme','Yapay zekâ','Açık kaynak']), (9002,array['Veri analizi','Makine öğrenmesi','Sağlık verisi']),
  (9003,array['Gömülü sistemler','Robotik','Otomasyon']), (9004,array['Akılcı ilaç kullanımı','Toplum sağlığı','Meslek tanıtımı']),
  (9005,array['Hareket ve egzersiz','Ergonomi','Rehabilitasyon'])) v(id, areas)
where c.id = v.id and (c.contact_email is null or c.socials = '{}'::jsonb or c.activity_areas = '{}');

-- Üniversitenin resmî YouTube kanalındaki kulüp videoları; kulübün eklediği video değişmez
update public.clubs c set video_youtube = 'https://www.youtube.com/shorts/' || v.video
from (values (95011,'S3257ri4HgQ'), (95012,'ulElXh58OLA'), (95014,'zBXbyVgJaQU')) v(id, video)
where c.id = v.id and c.video_youtube is null;

insert into public.committees (id, club_id, name, description, head_id) values
  (9001,9001,'Teknik & Ar-Ge Komitesi','Teknik geliştirme ve proje üretimi',public._u('990502003')),
  (9002,9001,'Organizasyon & İletişim Komitesi','Etkinlik planlama, servis lojistiği ve tanıtım',null)
on conflict do nothing;

insert into public.club_members (club_id, user_id, committee_id, role, status, joined_at)
select v.club, public._u(v.who), v.com, v.role, v.st, now() - v.ago::interval from (values
  (9001,'990502001',null::bigint,'president','ACTIVE','800 days'), (9001,'990502002',null,'vice_president','ACTIVE','700 days'),
  (9001,'990502003',9001,'committee_head','ACTIVE','500 days'), (9001,'990502004',9001,'committee_member','ACTIVE','300 days'),
  (9001,'990502011',null,'member','ACTIVE','120 days'), (9001,'990502012',null,'member','PENDING','1 day'),
  (9002,'990502011',null,'president','ACTIVE','600 days'), (9002,'990502004',null,'member','ACTIVE','90 days'),
  (9003,'990502012',null,'president','ACTIVE','600 days'), (9003,'990502003',null,'member','ACTIVE','200 days'),
  (9004,'990502013',null,'president','ACTIVE','700 days'), (9005,'990502014',null,'president','ACTIVE','650 days')
) v(club,who,com,role,st,ago)
on conflict do nothing;

-- Öteki demo kulüplerinin komiteleri, yönetimi ve üyeleri (yardımcısı veya komite başkanı olan kulübe ikincisi eklenmez)
insert into public.committees (id, club_id, name, description, head_id)
select v.id, v.club, v.name, v.descr, public._u(v.head::text) from (values
  (95001,9002,'Eğitim ve Atölye Komitesi','Atölye içerikleri ve uygulama verileri',990000010),
  (95002,9003,'Yarışma ve Proje Komitesi','Yarışma hazırlığı, pist ve malzeme',990000018),
  (95003,9004,'Sosyal Sorumluluk Komitesi','Toplum sağlığı çalışmaları ve geziler',990000027),
  (95004,9005,'Etkinlik Komitesi','Uygulamalı günler ve tanıtım',990000035)) v(id,club,name,descr,head)
on conflict do nothing;
update public.committees set head_id = public._u('990000003') where id = 9002 and head_id is null;

insert into public.club_members (club_id, user_id, committee_id, role, status, joined_at)
select v.club, public._u(v.who::text), (select id from public.committees where id = v.com), v.role, 'ACTIVE', now() - make_interval(days => 150 + v.who % 40 * 5)
from (values
  (9001,990000003,9002,'committee_head'), (9001,990000004,9002,'committee_member'), (9001,990000005,9001,'committee_member'),
  (9002,990000008,null,'vice_president'), (9002,990000010,95001,'committee_head'), (9002,990000011,95001,'committee_member'),
  (9003,990000016,null,'vice_president'), (9003,990000018,95002,'committee_head'), (9003,990000019,95002,'committee_member'),
  (9004,990000025,null,'vice_president'), (9004,990000027,95003,'committee_head'), (9004,990000028,95003,'committee_member'),
  (9005,990000033,null,'vice_president'), (9005,990000035,95004,'committee_head'), (9005,990000036,95004,'committee_member')
) v(club,who,com,role)
where (v.role <> 'vice_president' or not exists (select 1 from public.club_members m where m.club_id = v.club and m.role = 'vice_president' and m.status = 'ACTIVE'))
  and (v.role <> 'committee_head' or exists (select 1 from public.committees k where k.id = v.com and k.head_id = public._u(v.who::text)))
on conflict do nothing;
insert into public.club_members (club_id, user_id, role, status, joined_at)
select v.club, public._u((990000000 + k)::text), 'member', 'ACTIVE', now() - make_interval(days => 5 + (k * 37 + v.club) % 330)
from (values (9001,2,23), (9002,7,24), (9003,14,30), (9004,22,37), (9005,28,40), (9005,1,1)) v(club, lo, hi), generate_series(v.lo, v.hi) k
on conflict do nothing;
update public.clubs c set secretary_id = public._u(v.who) from (values (9001,'990000002'), (9002,'990000009'), (9003,'990000017'), (9004,'990000026'), (9005,'990000034')) v(id, who)
where c.id = v.id and c.secretary_id is null;

-- ---------------------------------------------------------------------
-- 4. ETKİNLİKLER: tamamlanmış, canlı, servisli, çakışan, dolu ve onay bekleyen
-- ---------------------------------------------------------------------
insert into public.events (id, club_id, committee_id, title, description, category, start_time, end_time, location, quota,
  outbound_point, outbound_arrival, outbound_time, return_departure, return_point, return_time,
  service_quota_out, service_quota_return, poster_url, status, created_by)
select v.id, v.club, v.com, v.title, v.descr, v.cat, v.s, v.e, v.loc, v.q,
  case when v.svc then 'İzmit Otogar' end, case when v.svc then 'KOSTÜ Ana Kampüs A Kapısı' end, case when v.svc then v.s - interval '45 minutes' end,
  case when v.svc then 'KOSTÜ Ana Kampüs A Kapısı' end, case when v.svc then 'İzmit Merkez / Yürüyüş Yolu' end, case when v.svc then v.e + interval '15 minutes' end,
  case when v.svc then 30 else 0 end, case when v.svc then 20 else 0 end, v.img, v.st, public._u(v.who)
from (
  select * from (values
    (9001,9001,9001,'Python ile Makine Öğrenmesi Uygulama Semineri','Veri ön işleme, temel sınıflandırma ve model değerlendirme üzerine uygulamalı seminer.','Seminer',
      date_trunc('day', now(), 'Europe/Istanbul') - interval '7 days' + interval '13 hours', date_trunc('day', now(), 'Europe/Istanbul') - interval '7 days' + interval '15 hours','Mühendislik Binası Amfi 2',60,false,'/images/kampus-kutuphane.jpg','APPROVED','990502001'),
    (9002,9001,9002,'Kampüs Teknoloji Buluşması (Canlı)','Proje sergisi ve tanışma etkinliği. QR yoklama şu an açılabilir.','Sosyal',
      now() - interval '30 minutes', now() + interval '6 hours','Ana Bina Fuaye Stant Alanı',100,false,'/images/kampus-senlik.jpg','APPROVED','990502001'),
    (9003,9001,9001,'Yapay Zekâ ile Uygulama Geliştirme Atölyesi','LLM tabanlı uygulamalar üzerine uygulamalı atölye. Gidiş ve dönüş servisi vardır.','Atölye',
      date_trunc('day', now(), 'Europe/Istanbul') + interval '13 hours' + interval '3 days', date_trunc('day', now(), 'Europe/Istanbul') + interval '13 hours' + interval '3 days 3 hours','Merkez Konferans Salonu',50,true,'/images/kampus-1.jpg','APPROVED','990502001'),
    (9004,9003,null,'Endüstriyel Otomasyon ve PLC Çalıştayı','Aynı saatte olduğu için Yapay Zekâ Atölyesi ile çakışır (çakışma kontrolü örneği).','Atölye',
      date_trunc('day', now(), 'Europe/Istanbul') + interval '13 hours' + interval '3 days 1 hour', date_trunc('day', now(), 'Europe/Istanbul') + interval '13 hours' + interval '3 days 4 hours','Mühendislik Binası Amfi 2',40,false,null,'APPROVED','990502012'),
    (9005,9004,null,'Akılcı İlaç Kullanımı Paneli','Kontenjanı dolu etkinlik: yeni kayıtlar yedek listeye alınır.','Panel',
      date_trunc('day', now(), 'Europe/Istanbul') + interval '13 hours' + interval '6 days', date_trunc('day', now(), 'Europe/Istanbul') + interval '13 hours' + interval '6 days 2 hours','Sağlık Bilimleri Konferans Salonu',2,false,'/images/kampus-laboratuvar.jpg','APPROVED','990502013'),
    (9006,9001,9001,'Gömülü Sistemler ve IoT Atölyesi','Mikrodenetleyici tabanlı sensör ağları üzerine atölye.','Atölye',
      date_trunc('day', now(), 'Europe/Istanbul') + interval '13 hours' + interval '12 days', date_trunc('day', now(), 'Europe/Istanbul') + interval '13 hours' + interval '12 days 3 hours','Mühendislik Binası Amfi 2',30,false,null,'PENDING_ADVISOR','990502001'),
    (9007,9005,null,'Ergonomi ve Duruş Bozuklukları Atölyesi','Masa başı çalışanlar için uygulamalı atölye.','Atölye',
      date_trunc('day', now(), 'Europe/Istanbul') + interval '13 hours' + interval '14 days', date_trunc('day', now(), 'Europe/Istanbul') + interval '13 hours' + interval '14 days 2 hours','Sağlık Bilimleri Konferans Salonu',40,false,null,'PENDING_SKS','990502014')
  ) x(id,club,com,title,descr,cat,s,e,loc,q,svc,img,st,who)
) v
on conflict (id) do update set start_time = excluded.start_time, end_time = excluded.end_time,
  outbound_time = excluded.outbound_time, return_time = excluded.return_time;

-- Dönem boyunca yapılan ve yapılacak öteki örnek etkinlikler. Afişler public/images/afis klasöründedir.
insert into public.events (id, club_id, committee_id, title, description, category, mode, start_time, end_time, location, venue_id, quota,
  outbound_point, outbound_arrival, outbound_time, return_departure, return_point, return_time, service_quota_out, service_quota_return,
  poster_url, gallery, status, created_by, created_at, approved_at)
select v.id, v.club, (select id from public.committees where id = v.com), v.title, v.descr, v.cat, v.mode, v.s, v.e, v.loc,
  (select id from public.venues where name = v.loc), v.q,
  case when v.svc then 'KOSTÜ Ana Kampüs A Kapısı' end, case when v.svc then v.loc end, case when v.svc then v.s - interval '1 hour' end,
  case when v.svc then v.loc end, case when v.svc then 'KOSTÜ Ana Kampüs A Kapısı' end, case when v.svc then v.e + interval '15 minutes' end,
  case when v.svc then 30 else 0 end, case when v.svc then 30 else 0 end,
  '/images/afis/' || v.img || '.svg', v.photos, v.st, public._u(v.who), least(now(), v.s - interval '24 days'),
  case when v.st in ('APPROVED','CANCELLED') then least(now(), v.s - interval '16 days') end
from (values
  (95001,9001,9002,'Kulüp Tanışma Günü ve Proje Fikirleri','Kulübün komitelerini ve yıl boyunca geliştirilecek projeleri tanıtıyoruz. Yeni üyeler ilgi alanlarına göre ekiplere katılabilir.','Sosyal','Yüz yüze',
    public._at(-70,'12:00'),public._at(-70,'15:00'),'Ana Bina Fuaye Stant Alanı',80,false,'tanisma',array['/images/kampus-kulupler.jpg','/images/kampus-senlik.jpg'],'APPROVED','990502001'),
  (95002,9002,95001,'Sağlık Verisiyle Görselleştirme Atölyesi','Açık sağlık verileriyle grafik seçimi, eksik veri ve doğru yorumlama üzerine uygulamalı çalışma. Dizüstü bilgisayarınızı getirin.','Atölye','Yüz yüze',
    public._at(-56,'13:30'),public._at(-56,'16:30'),'Mühendislik Binası Amfi 2',40,false,'saglik-verisi',array['/images/kampus-laboratuvar.jpg'],'APPROVED','990502011'),
  (95003,9005,95004,'Doğru Duruş ve Esneme Günü','Ders aralarında uygulanabilecek duruş ve esneme hareketleri küçük gruplarla birebir gösterilir.','Etkinlik','Yüz yüze',
    public._at(-43,'11:00'),public._at(-43,'14:00'),'Açık Alan Stant Bölgesi',60,false,'durus',array['/images/kampus-senlik.jpg','/images/kampus-1.jpg'],'APPROVED','990502014'),
  (95004,9003,95002,'Arduino ile İlk Robotum','Motor sürücü, sensör okuma ve engelden kaçma algoritması. Malzemeleri kulüp sağlar.','Atölye','Yüz yüze',
    public._at(-34,'13:00'),public._at(-34,'17:00'),'Mühendislik Binası Amfi 2',30,false,'arduino',array['/images/kampus-laboratuvar.jpg'],'APPROVED','990502012'),
  (95005,9004,95003,'Eczanede Hasta İletişimi Semineri','Reçete danışmanlığında açık anlatım, soru sorma ve gizlilik üzerine örnek olaylarla seminer.','Seminer','Yüz yüze',
    public._at(-26,'14:00'),public._at(-26,'16:00'),'Sağlık Bilimleri Konferans Salonu',50,false,'hasta-iletisimi','{}','APPROVED','990502013'),
  (95006,9001,9001,'Git ile Takım Çalışması','Dal açma, birleştirme isteği ve çakışma çözme adımları çevrim içi ortamda birlikte uygulanır.','Atölye','Online',
    public._at(-18,'19:00'),public._at(-18,'21:00'),'Microsoft Teams',45,false,'git','{}','APPROVED','990502001'),
  (95007,9005,95004,'Spor Yaralanmalarında İlk Müdahale','Burkulma, kramp ve kas zorlanmasında ilk dakikalarda yapılacaklar; uygulamalı bandajlama.','Seminer','Yüz yüze',
    public._at(4,'15:30'),public._at(4,'17:00'),'Sağlık Bilimleri Konferans Salonu',60,false,'ilk-mudahale','{}','APPROVED','990502014'),
  (95008,9002,95001,'Veri Bilimine Başlangıç Söyleşisi','Hangi dersler, hangi araçlar, ilk proje nasıl seçilir? Sorularınızı önceden iletebilirsiniz.','Seminer','Online',
    public._at(5,'19:00'),public._at(5,'20:30'),'Microsoft Teams',100,false,'veri-bilimi','{}','APPROVED','990502011'),
  (95009,9001,9001,'Siber Güvenliğe Giriş Semineri','Parola güvenliği, oltalama saldırıları ve web uygulamalarında sık görülen açıklar.','Seminer','Yüz yüze',
    public._at(8,'13:30'),public._at(8,'16:00'),'Merkez Konferans Salonu',120,false,'siber-guvenlik','{}','APPROVED','990502001'),
  (95010,9005,95004,'Kampüs Yürüyüşü ve Nefes Egzersizleri','Başiskele kampüsünde hafif tempolu yürüyüş, ardından nefes ve gevşeme egzersizleri. Rahat ayakkabı yeterlidir.','Etkinlik','Yüz yüze',
    public._at(10,'10:00'),public._at(10,'11:30'),'Açık Alan Stant Bölgesi',80,false,'yuruyus','{}','APPROVED','990502014'),
  (95011,9003,95002,'Çizgi İzleyen Robot Yarışması','Takımlar en fazla üç kişiliktir. Robotlar pisti üç turda tamamlar; en iyi süre sayılır.','Turnuva','Yüz yüze',
    public._at(17,'10:00'),public._at(17,'16:00'),'Ana Bina Fuaye Stant Alanı',30,false,'robot-yarismasi','{}','APPROVED','990502012'),
  (95012,9004,95003,'Tıbbi Bitkiler Gezisi','Tıbbi bitkileri doğal ortamında tanıma gezisi. Kampüsten gidiş ve dönüş servisi vardır.','Gezi','Yüz yüze',
    public._at(20,'09:30'),public._at(20,'15:30'),'Kartepe, Kocaeli',30,true,'tibbi-bitkiler','{}','APPROVED','990502013'),
  (95013,9002,95001,'Sağlıkta Yapay Zekâ Paneli','Görüntüleme, erken tanı ve hasta takibinde yapay zekâ; etik ve mahremiyet başlıkları.','Panel','Yüz yüze',
    public._at(24,'13:00'),public._at(24,'16:00'),'Merkez Konferans Salonu',200,false,'yapay-zeka-paneli','{}','APPROVED','990502011'),
  (95014,9003,95002,'Drone Uçuş Gösterimi','Açık alanda uçuş güvenliği anlatımı ve kısa gösterim.','Etkinlik','Yüz yüze',
    public._at(9,'14:00'),public._at(9,'15:30'),'Açık Alan Stant Bölgesi',50,false,'drone','{}','CANCELLED','990502012'),
  (95015,9004,95003,'Cilt Bakımında Doğru Bilinen Yanlışlar','Güneş koruyucu, nemlendirici ve içerik okuma üzerine bilgilendirme semineri.','Seminer','Yüz yüze',
    public._at(27,'14:00'),public._at(27,'15:30'),'Sağlık Bilimleri Konferans Salonu',60,false,'cilt-bakimi','{}','PENDING_ADVISOR','990502013'),
  (95016,9002,95001,'Veri Yarışması Takım Buluşması','Bahar dönemindeki veri yarışması için takım kurma ve konu seçimi.','Sosyal','Online',
    public._at(30,'19:00'),public._at(30,'20:30'),'Microsoft Teams',40,false,'veri-yarismasi','{}','DRAFT','990502011')
) v(id,club,com,title,descr,cat,mode,s,e,loc,q,svc,img,photos,st,who)
on conflict (id) do update set start_time = excluded.start_time, end_time = excluded.end_time,
  outbound_time = excluded.outbound_time, return_time = excluded.return_time
  where excluded.end_time > now(); -- yapılmış etkinliğin tarihi değişmez
update public.events set video_youtube = 'https://www.youtube.com/watch?v=kOddVRzYWNY' where id = 95010 and video_youtube is null; -- kampüs tanıtımı

-- Onay adımları ve notları (yalnızca SKS, danışman, kulüp başkanı ve yardımcısı görür)
insert into public.event_reviews (event_id, stage, decision, note, reviewer_id, created_at)
select e.id, v.stage, v.decision, v.note, public._u(v.who), least(now() - v.ago, e.start_time - interval '16 days' - v.ago)
from (values
  (9007,'advisor','approve','Malzeme listesi uygundur.','denizaydin',interval '1 day'),
  (95007,'advisor','approve',null,'denizaydin',interval '2 days'), (95007,'sks','approve','Salona sedye ve minder konacak.','sks',interval '1 day'),
  (95009,'advisor','approve','Konu ve içerik uygun.','leventsoylu',interval '3 days'), (95009,'sks','approve','Salon ve ses sistemi 13.00''te hazır olacak.','sks',interval '1 day'),
  (95012,'advisor','approve','Katılımcı listesi gezi günü SKS''ye verilecek.','denizaydin',interval '3 days'), (95012,'sks','approve','Servis aracı ayrıldı.','sks',interval '1 day'),
  (95013,'advisor','approve',null,'selinkarahan',interval '2 days'), (95013,'sks','approve','Fuayede iki karşılama masası kullanılabilir.','sks',interval '1 day'),
  (95016,'advisor','revise','Katılım koşullarını ve bağlantının ne zaman paylaşılacağını ekleyin.','selinkarahan',interval '1 day')
) v(ev,stage,decision,note,who,ago) join public.events e on e.id = v.ev
where not exists (select 1 from public.event_reviews r where r.event_id = v.ev);

insert into public.event_registrations (event_id, user_id, outbound_service, return_service, status, attended, attended_at)
select v.ev, public._u(v.who), v.o, v.r, v.st, v.att, case when v.att then now() - interval '7 days' end from (values
  (9001,'990502004',false,false,'CONFIRMED',true), (9001,'990502005',false,false,'CONFIRMED',true),
  (9001,'990502011',false,false,'CONFIRMED',false), (9002,'990502005',false,false,'CONFIRMED',false),
  (9002,'990502004',false,false,'CONFIRMED',false), (9003,'990502004',true,false,'CONFIRMED',false),
  (9003,'990502011',true,true,'CONFIRMED',false), (9005,'990502014',false,false,'CONFIRMED',false),
  (9005,'990502011',false,false,'CONFIRMED',false), (9005,'990502004',false,false,'WAITLIST',false)
) v(ev,who,o,r,st,att)
on conflict do nothing;

insert into public.event_feedback (event_id, user_id, rating, comment)
values (9001, public._u('990502004'), 5, 'Örnekler çok açıklayıcıydı, devamını bekliyoruz.') on conflict do nothing;

-- Örnek öğrencilerin kayıtları: yapılmış etkinliklerde altıda beşinin yoklaması alınmıştır
insert into public.event_registrations (event_id, user_id, outbound_service, return_service, status, attended, attended_at, created_at)
select e.id, public._u((990000000 + k)::text), e.service_quota_out > 0 and k % 3 > 0, e.service_quota_return > 0 and k % 4 > 0, 'CONFIRMED',
  e.end_time < now() and k % 6 > 0, case when e.end_time < now() and k % 6 > 0 then e.start_time + make_interval(mins => k % 15) end,
  least(now(), e.start_time - make_interval(days => 1 + k % 9))
from (values (95001,1,30), (95002,8,31), (95003,22,40), (95004,12,32), (95005,20,40), (95006,2,24), (95007,18,40), (95008,5,26), (95009,2,34),
  (95010,1,1), (95010,28,40), (95011,14,33), (95012,19,40), (95013,6,36), (95014,10,20)) v(ev, lo, hi)
join public.events e on e.id = v.ev, generate_series(v.lo, v.hi) k
on conflict do nothing;

insert into public.event_feedback (event_id, user_id, rating, comment, created_at)
select r.event_id, r.user_id, 5 - (n % 3 = 0)::int - (n % 11 = 0)::int,
  case when n % 2 = 0 then (array['Uygulama bölümü çok faydalıydı.','Konu anlatımı sade ve akıcıydı.','Soru-cevap bölümü biraz daha uzun olabilirdi.','İlk kez katıldım, memnun kaldım.',
    'Kaynak listesinin paylaşılması iyi oldu.','Düzen iyiydi, zamanında başladı.','Devamını bekliyoruz.'])[1 + n % 7] end, r.attended_at + interval '1 day'
from (select x.*, (p.student_no::bigint - 990000000)::int as n from public.event_registrations x join public.profiles p on p.id = x.user_id
      where x.event_id between 95001 and 95006 and x.attended and p.student_no like '99%') r
where n > 1 and n % 5 < 3
on conflict do nothing;

-- Sonuç bildirimleri: üçü sonuçlandı, biri SKS incelemesinde; 95005 gecikmiş, 95006 süresi içinde bekliyor
insert into public.event_reports (event_id, summary, speakers, partners, participant_count, certificate_count, in_kind_income, status, submitted_by, submitted_at, reviewed_by, reviewed_at)
select e.id, v.summary, v.speakers, v.partners, s.attended_count, v.certs, v.kind, v.st, public._u(v.who), e.end_time + v.after,
  case when v.st = 'APPROVED' then public._u('sks') end, case when v.st = 'APPROVED' then e.end_time + v.after + interval '2 days' end
from (values
  (95001,'Kulübün çalışma alanları tanıtıldı, 12 proje fikri toplandı ve üç ekip kuruldu.','Kulüp yönetim kurulu',null,0,null,'APPROVED','990502001',interval '5 days'),
  (95002,'Katılımcılar açık sağlık verileriyle üç farklı grafik hazırladı ve yorumladı.','Kulüp eğitim komitesi',null,20,null,'APPROVED','990502011',interval '6 days'),
  (95003,'Dört istasyonda duruş kontrolü ve esneme uygulaması yapıldı; broşür dağıtıldı.','Fizyoterapi bölümü öğrencileri',null,0,'200 adet broşür','SUBMITTED','990502014',interval '12 days'),
  (95004,'On takım engelden kaçan robotunu tamamladı; kısa bir deneme sürüşü yapıldı.','Kulüp proje ekibi',null,17,'10 adet Arduino seti','APPROVED','990502012',interval '4 days')
) v(ev,summary,speakers,partners,certs,kind,st,who,after) join public.events e on e.id = v.ev join public.event_stats s on s.event_id = v.ev
on conflict do nothing;

-- Karar defterleri
insert into public.club_meetings (id, club_id, kind, held_on, attendee_count, decisions, created_by)
select v.id, v.club, v.kind, current_date - v.ago, v.n, v.txt, public._u(v.who) from (values
  (95001,9001,'general',66,24,'Yönetim ve denetim kurulu üyeleri seçildi. Güz dönemi etkinlik planı kabul edildi.','990502001'),
  (95002,9001,'board',50,6,'Komitelerin görev dağılımı yapıldı. Afişlerin etkinlikten iki hafta önce hazırlanmasına karar verildi.','990502001'),
  (95003,9001,'board',15,7,'Siber güvenlik semineri için salon ve ses sistemi istenmesine karar verildi.','990502002'),
  (95004,9002,'general',64,18,'Yönetim kurulu yenilendi. Bahar döneminde bir panel düzenlenmesi kabul edildi.','990502011'),
  (95005,9002,'board',40,5,'Atölyelerde yalnızca açık veri kullanılmasına karar verildi.','990502011'),
  (95006,9003,'general',62,16,'Yarışma ve Proje Komitesi kuruldu, komite başkanı seçildi.','990502012'),
  (95007,9003,'board',37,5,'Arduino atölyesinin malzeme listesi onaylandı.','990502012'),
  (95008,9003,'board',8,5,'Robot yarışmasının kuralları ve hakem listesi belirlendi.','990502012'),
  (95009,9004,'general',65,13,'Yönetim kurulu seçildi. Tıbbi bitkiler gezisi yıllık plana alındı.','990502013'),
  (95010,9005,'board',22,5,'Kampüs yürüyüşlerinin her ay yapılmasına karar verildi.','990502014')
) v(id,club,kind,ago,n,txt,who)
on conflict do nothing;

insert into public.club_comments (id, club_id, user_id, content)
select v.id, v.club, public._u(v.who), v.txt from (values
  (95001,9001,'990000005','Proje ekiplerine katılmak çok kolay oldu.'), (95002,9002,'990000012','Atölyedeki veri kümelerinin paylaşılması çok iyiydi.'),
  (95003,9003,'990000020','Yarışma öncesi açık atölye günleri işe yarıyor.'), (95004,9004,'990000029','Meslekten konuklarla tanışmak motive edici.'),
  (95005,9005,'990000034','Esneme programını her sabah uyguluyorum.')) v(id,club,who,txt)
on conflict do nothing;

insert into public.club_comments (id, club_id, user_id, content)
values (9001, 9001, public._u('990502004'), 'Atölyeler çok verimli geçiyor, herkese öneririm.') on conflict do nothing;

-- ---------------------------------------------------------------------
-- 5. REZERVASYON, GÖREV, MESAJ, DUYURU, BİLDİRİM
-- ---------------------------------------------------------------------
insert into public.reservations (id, club_id, event_id, venue_id, requested_by, start_time, end_time, status)
select 9002, 9005, 9007, (select id from public.venues where name = 'Sağlık Bilimleri Konferans Salonu'), public._u('990502014'),
  start_time, end_time, 'PENDING_SKS' from public.events where id = 9007
on conflict (id) do nothing;

-- Onaylı salon kayıtları. Salon o saatte başka bir gerçek kayıtla doluysa demo kaydı atlanır, dosya durmaz.
do $res$
declare r record;
begin
  for r in
    select 9001 as id, club_id, id as event_id, (select id from public.venues where name = 'Merkez Konferans Salonu') as venue_id, public._u('990502001') as who,
      start_time - interval '1 hour' as s, end_time + interval '1 hour' as e, null::text as purpose from public.events where id = 9003
    union all
    select 9003, 9002, null, (select id from public.venues where name = 'Açık Alan Stant Bölgesi'), public._u('990502011'),
      d + interval '10 hours', d + interval '16 hours', 'Veri Bilimi tanışma standı'
      from (select date_trunc('day', now(), 'Europe/Istanbul') + interval '2 days' as d) x
    union all
    select id, club_id, id, venue_id, created_by, start_time - interval '30 minutes', end_time + interval '30 minutes', null
      from public.events where id between 95007 and 95013 and status = 'APPROVED' and venue_id is not null
  loop
    begin
      insert into public.reservations (id, club_id, event_id, venue_id, requested_by, start_time, end_time, status, purpose)
      values (r.id, r.club_id, r.event_id, r.venue_id, r.who, r.s, r.e, 'APPROVED', r.purpose)
      on conflict (id) do update set start_time = excluded.start_time, end_time = excluded.end_time;
    exception when exclusion_violation then
      raise notice 'Salon % ile % arasında dolu; demo rezervasyonu % atlandı.', r.s, r.e, r.id;
    end;
  end loop;
end $res$;

insert into public.reservation_equipment (reservation_id, equipment_id, qty)
select r.id, q.id, v.qty from (values (9001,'Telsiz Mikrofon',2), (9001,'Seyyar Ses Sistemi',1), (95009,'Telsiz Mikrofon',2), (95009,'Projektör',1),
  (95011,'Stant Masası',6), (95011,'Seyyar Ses Sistemi',1), (95013,'Telsiz Mikrofon',4), (95013,'Roll-up Stand',4)) v(res, name, qty)
join public.reservations r on r.id = v.res join public.equipment q on q.name = v.name
on conflict do nothing;

insert into public.tasks (id, club_id, committee_id, event_id, title, description, assignee_id, due_date, status, created_by) values
  (9001,9001,9001,9003,'Atölye sunumunu hazırla','Demo uygulama ve slaytlar.',public._u('990502004'),current_date + 2,'TODO',public._u('990502001')),
  (9002,9001,9001,9003,'Laboratuvar bilgisayarlarını kontrol et','Python ve gerekli paketler kurulu olmalı.',null,current_date + 2,'TODO',public._u('990502001'))
on conflict do nothing;
insert into public.tasks (id, club_id, committee_id, event_id, title, description, assignee_id, due_date, status, submission_note, submitted_at, created_by)
select v.id, v.club, (select id from public.committees where id = v.com), e.id, v.title, v.descr, public._u(v.who), (e.start_time - v.before)::date, v.st, v.note,
  case when v.note is not null then least(now() - interval '1 day', e.start_time - v.before) end, public._u(v.by) from (values
  (95001,9001,9002,95009,'Seminer afişini hazırla','Dijital ekran ve sosyal medya için iki boy.','990000003',interval '4 days','IN_PROGRESS',null,'990502001'),
  (95002,9001,9001,95009,'Örnek uygulamayı kur','Canlı gösterim için güvenli deneme ortamı.','990502004',interval '2 days','TODO',null,'990502003'),
  (95003,9001,9002,95009,'Kayıt masası nöbet listesi','Girişte iki kişi QR yoklamayı açacak.','990000004',interval '3 days','SUBMITTED','Liste hazır: 13.00-16.00 arası iki nöbet.','990502001'),
  (95004,9001,9002,95001,'Tanışma günü fotoğraflarını seç','Kulüp sayfası için altı kare.','990000004',interval '-3 days','DONE','Seçilen kareler galeriye eklendi.','990502001'),
  (95005,9003,95002,95011,'Yarışma pistini çiz','Siyah şerit, beyaz zemin; iki yedek pist.','990000018',interval '5 days','IN_PROGRESS',null,'990502012'),
  (95006,9003,95002,95011,'Hakem ve süre tutma planı','Her pist için bir hakem ve bir kronometre.','990000019',interval '3 days','TODO',null,'990502012')
) v(id,club,com,ev,title,descr,who,before,st,note,by) join public.events e on e.id = v.ev
on conflict do nothing;

insert into public.sks_messages (id, club_id, sender_id, subject, body)
values (9001,9001,public._u('990502001'),'Konferans salonu ses sistemi','Atölye günü ses sistemini 1 saat erken teslim alabilir miyiz?') on conflict do nothing;
insert into public.sks_messages (id, club_id, sender_id, subject, body, status, reply, replied_at, read_at) values
  (95001,9004,public._u('990502013'),'Gezi için ikinci otobüs','Tıbbi bitkiler gezisine ilgi yüksek. İkinci bir otobüs için bütçe ayrılabilir mi?','OPEN',null,null,null),
  (95002,9002,public._u('990502011'),'Panel için karşılama masası','Sağlıkta Yapay Zekâ Paneli günü fuayede iki karşılama masası kullanabilir miyiz?','ANSWERED','Uygundur. Masalar etkinlik günü 11.00''de hazır olur.',now() - interval '1 day',now() - interval '2 days')
on conflict do nothing;

insert into public.announcements (id, club_id, title, body, pinned, created_by) values
  (9001,null,'2026-2027 Kulüp Başvuruları Açıldı','Yeni kulüp kuruluş başvuruları akademik danışman ve SKS onayına açıldı.',true,public._u('sks')),
  (9002,null,'Salon taleplerini en az 7 gün önce iletin','Konferans salonu ve ekipman tahsis talepleri etkinlikten en az 7 gün önce gönderilmelidir.',false,public._u('sks')),
  (9003,9001,'Yapay Zekâ Atölyesi kayıtları başladı','Servisli katılım kaydı Etkinlikler sayfasında açık.',false,public._u('990502001'))
on conflict do nothing;

-- Resmî sitedeki haber ve duyurulardan derlenen kısa özetler; tarihler yayım tarihleridir, süresi dolan başvuru duyurusu kendiliğinden kalkar
insert into public.announcements (id, club_id, title, body, created_at, expires_at, created_by)
select v.id, v.club, v.title, v.body || E'\n\nKaynak: https://kocaelisaglik.edu.tr' || v.src, (v.d || ' 09:00+03')::timestamptz, v.until::date, public._u('sks')
from (values
  (95001,null::bigint,'Gebze OSB MYO: bahar İME başvuruları 18 Ocak''ta açılıyor','İşletmede Mesleki Eğitim (İME) başvuruları 18 Ocak 2027''de başlar; evrak teslimi için son gün 1 Şubat 2027''dir. Uygulama 14 hafta sürer.',
    '/duyurular/gebze-osb-myo-2026-2027-bahar-ime-basvuru-duyurusu','2026-12-23','2027-02-01'),
  (95002,null,'II. Paramedik Bilim ve Şenlik Günleri tamamlandı','21-22 Aralık''taki programın ilk günü Konferans Salonu''nda acil sağlık hizmetleri sempozyumu, ikinci günü triyaj ve arama kurtarma uygulamaları, sahra hastanesi tanıtımı, kariyer buluşmaları ve konser yapıldı.',
    '/haberler/universitemizde-paramedikler-bilim-ve-saha-deneyimiyle-bulustu','2026-12-22',null),
  (95003,null,'Bahar dönemi yüksek lisans başvuruları başladı','Başvurular 24 Ocak 2027''ye kadar sürüyor. Mülakatlar 26-28 Ocak''ta yapılacak, sonuçlar 29 Ocak''ta duyurulacak; kesin kayıt 1-10 Şubat arasında.',
    '/duyurular/2026-2027-bahar-donemi-yuksek-lisans-program-basvurusu-duyurusu','2026-12-21','2027-01-24'),
  (95004,95012,'SiberFest''26 siber güvenlik yarışması tamamlandı','ÜNİDES ve IEEE iş birliğiyle iki gün süren yarışmada takımlar ağ analizi ve bayrak yakalama (CTF) görevlerini çözdü; dereceye girenler ödüllerini aldı.',
    '/haberler/gelecegin-siber-guvenlik-uzmanlari-universitemizde-yaristi','2026-12-21',null),
  (95005,null,'KOSTÜ Kariyer Takip Sistemi açıldı',E'Öğrenciler ve mezunlar öz geçmişini hazırlayabiliyor, bölümüne uygun iş ve staj ilanlarını ve kariyer etkinliklerini tek yerden izleyebiliyor.\n\nAdres: https://kariyertakip.kocaelisaglik.edu.tr/',
    '/haberler/universitemizde-kariyer-firsatlari-artik-tek-platformda','2026-12-17',null),
  (95006,95016,'KOSDİTEK ilk saha projesini tamamladı','Kulüp, bir çocuk evleri sitesinde akademisyenler eşliğinde ağız ve diş sağlığı eğitimi ve taraması yaptı; üç boyutlu yazıcıyla ürettiği figürlü diş macunu aparatlarını çocuklara hediye etti.',
    '/haberler/dis-hekimligi-fakultemizden-teknoloji-destekli-sosyal-sorumluluk-projesi','2026-12-16',null),
  (95007,95011,'Millî Teknoloji Zirvesi KOSTÜ''de yapıldı','KOSTÜ ve Kocaeli Üniversitesi TEKNOFEST kulüplerinin düzenlediği zirvede ASELSAN, STM, TUSAŞ ve ROKETSAN temsilcileri öğrencilerle buluştu; öğrenci yapımı araçlar sergilendi.',
    '/haberler/milli-teknoloji-hamlesinin-kalbi-universitemizde-atti','2026-12-11',null),
  (95008,null,'İlk ve Acil Yardım öğrencileri NADMEX fuarını gezdi','Avrupa MYO İlk ve Acil Yardım Programı öğrencileri, uluslararası afet yönetimi fuarı NADMEX''te afete hazırlık ve acil müdahale çalışmalarını yerinde inceledi.',
    '/haberler/ogrencilerimiz-uluslararasi-nadmex-afet-yonetimi-fuari-ve-zirvesine-katildi','2026-12-11',null)
) v(id,club,title,body,src,d,until)
where v.club is null or exists (select 1 from public.clubs c where c.id = v.club)
on conflict do nothing;
insert into public.announcements (id, club_id, title, body, created_at, created_by) values
  (95009,null,'Etkinlik ve sonuç bildirimi süreleri','Öğrenci Kulüpleri Yönergesi''ne göre etkinlik talebi en az 15 gün önce açılır, sonuç bildirimi etkinlikten sonraki 15 iş günü içinde verilir. Adım adım özet Rehber sayfasındadır.'
    || E'\n\nYönerge: https://kocaelisaglik.edu.tr/media/uploads/saglik-kultur-spor/ogrenci_kulupleri_yonergesi_14_12.pdf',now() - interval '6 days',public._u('sks')),
  (95010,9003,'Robot yarışması için takım arıyoruz','Çizgi izleyen robot yarışmasına en fazla üç kişilik takımlarla katılabilirsiniz. Robotu olmayanlar için atölye günleri açıktır.',now() - interval '2 days',public._u('990502012')),
  (95011,9005,'Aylık kampüs yürüyüşleri başlıyor','İlk yürüyüşün kaydı Etkinlikler sayfasında. Katılım bütün öğrencilere açıktır.',now() - interval '1 day',public._u('990502014'))
on conflict do nothing;

insert into public.notifications (id, user_id, sender, title, body) values
  (9001,public._u('990502001'),'SKS Daire Başkanlığı','Güz dönemi faaliyetleri','Etkinlik ve mekân başvuruları açılmıştır.'),
  (9002,public._u('990502004'),'Kerem Yılmaz','Size yeni bir görev atandı','Atölye sunumunu hazırla')
on conflict do nothing;

-- Kimlik sayaçlarını demo id'lerinin üzerine taşı
do $$ declare t text; begin
  foreach t in array array['clubs','committees','events','reservations','club_comments','tasks','sks_messages','announcements','notifications','club_meetings'] loop
    execute format('select setval(pg_get_serial_sequence(%L, ''id''), (select max(id) from public.%I))', 'public.' || t, t);
  end loop;
end $$;

drop function public._seed_user(uuid, text, text, jsonb);
drop function public._u(text);
drop function public._at(integer, interval);

commit;
