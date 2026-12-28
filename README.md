<div align="center">

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/banner-sabit.svg">
  <img src="docs/banner.svg" alt="KOSTÜ Base: öğrenci toplulukları ve kulüp etkinlikleri için yönetim portalı" width="100%">
</picture>

[![Next.js 16](docs/rozet/nextjs.svg)](https://nextjs.org)
[![Supabase](docs/rozet/supabase.svg)](https://supabase.com)
[![Tailwind CSS 4](docs/rozet/tailwind.svg)](https://tailwindcss.com)
[![TypeScript 5](docs/rozet/typescript.svg)](https://www.typescriptlang.org)
[![React 19](docs/rozet/react.svg)](https://react.dev)

**Kocaeli Sağlık ve Teknoloji Üniversitesi (KOSTÜ) öğrenci toplulukları ve kulüp etkinlikleri için geliştirilmiş modern yönetim portalı.**

<a href="https://kostu-base-pi.vercel.app"><img src="docs/canli-site.svg" alt="Canlı siteyi aç: kostu-base-pi.vercel.app" height="46"></a>

[Özellikler](#özellikler) · [Ekran görüntüleri](#ekran-görüntüleri) · [Roller](#roller) · [Mimari](#mimari) · [Kurulum](#kurulum) · [English](#english)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/ekran/ana-sayfa-koyu.webp">
  <img src="docs/ekran/ana-sayfa-acik.webp" alt="KOSTÜ Base ana sayfası: kampüs görseli, kulüp ve etkinlik sayıları" width="100%">
</picture>

</div>

Kulüp kurma başvurusu, etkinlik onayı, servisli kayıt, karekodlu yoklama ve katılım belgesi aynı portalda yürür. Arayüz dört dilde, açık ve koyu temada çalışır.

## Özellikler

| Alan | Neler var |
| --- | --- |
| **Etkinlik kaydı** | Gidiş ve dönüş servisi ayrı ayrı seçilir. Kontenjan dolunca yedek liste açılır; biri iptal edince sıradaki kişi kendiliğinden kaydolur. Aynı saatte iki etkinliğe kayıt olunamaz. |
| **Karekodlu yoklama** | Ekrandaki kod 20 saniyede bir yenilenir ve HMAC-SHA256 ile imzalanır. Süresi geçen kodun fotoğrafı kabul edilmez. |
| **Katılım belgesi** | Yoklaması alınan kişi belgesini PDF olarak indirir. Belgedeki karekod, giriş gerektirmeyen doğrulama sayfasını açar. |
| **İki aşamalı onay** | Kulüp başvurusu ve etkinlik talebi önce akademik danışmana, sonra SKS'ye gider. Ret ve revizyonda gerekçe zorunludur; gerekçeyi yalnızca yetkili roller görür. |
| **Mekân ve ekipman** | Salonların saatlik doluluğu çizelgede görünür, çakışan rezervasyonu veritabanı engeller. Ekipmanın teslimi ve iadesi izlenir. |
| **Komite ve görevler** | Kulüp komiteleri, görev panosu, not veya dosyayla teslim. |
| **Görsel ve video** | Etkinlik afişi ve fotoğrafları, YouTube ve Instagram videosu, görselli duyuru. |
| **SKS yönetimi** | Kullanıcı arama, rol değiştirme, hesap kapatma, denetim kaydı, PDF ve Excel raporları. |
| **Sistem yönetimi** | Süper admin sitenin görsellerini, ana sayfa videolarını, dört dildeki metinlerini ve iletişim bilgilerini değiştirir; hesap açar, şifre ve rol verir. Kulüp, etkinlik, salon, duyuru, video ve katılım belgesi kayıtlarını veritabanına girmeden düzeltir veya siler. |
| **Arayüz** | Türkçe, Azerbaycanca, İngilizce ve Rusça. Açık ve koyu tema, `Ctrl K` araması, takvim aboneliği, tarayıcı bildirimi. Ana sayfanın arkasında üniversitenin tanıtım videoları döner; üst menüdeki düğme videoyu kapatır. |

## Ekran görüntüleri

GitHub temanıza göre açık veya koyu görünür.

<table>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/ekran/etkinlikler-koyu.webp">
        <img src="docs/ekran/etkinlikler-acik.webp" alt="Etkinlik listesi: kontenjan, servis saatleri ve kayıt düğmesi">
      </picture>
      <br><b>Etkinlikler</b><br>Kontenjan, servis saatleri ve tek tıkla kayıt
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/ekran/yoklama-koyu.webp">
        <img src="docs/ekran/yoklama-acik.webp" alt="Karekodlu yoklama penceresi: kod, geri sayım ve yoklama sayısı">
      </picture>
      <br><b>Karekodlu yoklama</b><br>Geri sayım bitince kod yenilenir
    </td>
  </tr>
  <tr>
    <td>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/ekran/gorevler-koyu.webp">
        <img src="docs/ekran/gorevler-acik.webp" alt="Kulüp panelindeki görev panosu">
      </picture>
      <br><b>Görev panosu</b><br>Komite görevleri dört sütunda izlenir
    </td>
    <td>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/ekran/mekan-koyu.webp">
        <img src="docs/ekran/mekan-acik.webp" alt="Salonların saatlik doluluk çizelgesi ve ekipman stoku">
      </picture>
      <br><b>Mekân ve ekipman</b><br>Dolu saatler kilitlidir
    </td>
  </tr>
  <tr>
    <td>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/ekran/kullanicilar-koyu.webp">
        <img src="docs/ekran/kullanicilar-acik.webp" alt="SKS panelinde kullanıcı yönetimi tablosu">
      </picture>
      <br><b>SKS kullanıcı yönetimi</b><br>Arama, rol değiştirme ve hesap kapatma
    </td>
    <td>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/ekran/arama-koyu.webp">
        <img src="docs/ekran/arama-acik.webp" alt="Portal içi arama penceresi: robot aramasının sonuçları">
      </picture>
      <br><b>Portal içi arama</b><br><code>Ctrl K</code> ile her sayfadan açılır
    </td>
  </tr>
</table>

<details>
<summary><b>İstatistikler ve telefon görünümü</b></summary>
<br>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/ekran/istatistik-koyu.webp">
  <img src="docs/ekran/istatistik-acik.webp" alt="İstatistik sayfası: aylara ve türlere göre etkinlikler" width="100%">
</picture>
<br><br>
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/ekran/mobil-ana-koyu.webp">
    <img src="docs/ekran/mobil-ana-acik.webp" alt="Ana sayfanın telefon görünümü" width="300">
  </picture>
  &nbsp;&nbsp;
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/ekran/mobil-etkinlik-koyu.webp">
    <img src="docs/ekran/mobil-etkinlik-acik.webp" alt="Etkinlik listesinin telefon görünümü" width="300">
  </picture>
</p>
</details>

## Roller

Ziyaretçiden kulüp başkanına kadar her satır, bir öncekinin yetkilerini de taşır.

| Rol | Yapabildikleri |
| --- | --- |
| **Ziyaretçi** | Kulüpleri, etkinlikleri, duyuruları ve istatistikleri görür, katılım belgesi doğrular |
| **Öğrenci** | Kulübe üye olur, etkinliğe kaydolur, yoklama verir, belgesini indirir, katıldığı etkinliği değerlendirir, yeni kulüp başvurusu yapar |
| **Komite üyesi** | Görev panosunu görür, kendisine verilen görevi teslim eder |
| **Komite başkanı** | Etkinlik talebi açar, fotoğraf ve video ekler, yoklama başlatır, mekân ve ekipman ister, komitesine görev verir |
| **Başkan yardımcısı** | Kulüp bilgilerini ve duyuruları düzenler, komite kurar, sonuç bildirimini ve karar defterini doldurur |
| **Kulüp başkanı** | Üye kabul eder veya çıkarır, kulüp içi rolleri dağıtır, başkanlığı devreder |
| **Akademik danışman** | Danışmanı olduğu kulüplerin başvuru ve etkinliklerine ilk onayı verir, kulüp adına mekân ister |
| **SKS yetkilisi** | Son onayı verir, salonları ve ekipmanı yönetir, genel duyuru yayınlar, kullanıcıları yönetir, denetim kaydını görür |
| **Süper admin** | SKS yetkilerinin tamamını taşır. Sitenin görsel ve metinlerini değiştirir, hesap açar, siler ve şifre verir, SKS hesaplarını da yönetir, bütün kayıtları düzeltir. Kendi hesabını kapatamaz, rolünü düşüremez |

Madde madde yetki matrisi [SRS belgesinin](SRS_RAPORU_v1.1.md) 2.3 bölümündedir.

```mermaid
flowchart LR
  K["Kulüp yönetimi<br/>talep açar"] --> D{"Akademik danışman"}
  D -- onay --> S{"SKS"}
  S -- onay --> Y(["Yayında<br/>salon kilitlenir"])
  D -- revizyon --> K
  S -- revizyon --> K
  D -- ret --> R(["Reddedildi"])
  S -- ret --> R
```

## Mimari

```mermaid
flowchart LR
  T["Tarayıcı<br/>React 19, Tailwind CSS 4"]
  subgraph N["Next.js 16"]
    P["Sayfalar<br/>App Router"]
    A["API uçları<br/>yoklama, PDF, takvim, bildirim, hesap"]
  end
  subgraph S["Supabase"]
    G["Auth<br/>kurumsal e-posta"]
    R["Okuma<br/>RLS ile süzülür"]
    F["Yazma<br/>yetki denetimli fonksiyonlar"]
    O["Storage<br/>afiş, tüzük, görev dosyası"]
    D[("PostgreSQL<br/>25 tablo")]
    L["Realtime<br/>canlı güncelleme"]
  end
  T --> P
  T --> A
  T --> G
  T --> R
  T --> F
  T --> O
  P --> R
  A --> F
  A --> G
  R --> D
  F --> D
  D --> L
  L --> T
```

- **Yazma tek yoldan geçer.** İstemci tablolara doğrudan yazamaz. Rolü ve iş kuralını veritabanı fonksiyonu kendi içinde denetler.
- **Okuma satır satır süzülür.** 25 tablonun tamamında RLS açıktır. Rol, oturum belirtecinden değil güncel tablodan okunur.
- **Kurallar veritabanında durur.** Salon çakışmasını `EXCLUDE USING gist` kısıtı, kontenjan aşımını satır kilidi engeller.
- **Gizli anahtarlar dışarı çıkmaz.** Karekod ve belge imza anahtarı API'ye kapalı şemadadır. Sunucu uçları kullanıcının kendi oturumuyla çalışır. Servis anahtarını yalnızca hesap açma ve şifre verme ucu, veritabanı süper admin yetkisini onayladıktan sonra kullanır; anahtar tarayıcıya gönderilmez.
- **Kişisel veri azaltılır.** E-postalar herkese açık sayfalarda yer almaz, girişsiz ziyaretçi öğrenci adlarını kısaltılmış görür.
- **Eksik çeviri yayına çıkmaz.** Sözlükte olmayan arayüz metni derleme hatası verir.

<details>
<summary><b>Klasör yapısı</b></summary>

```text
src/app/
  clubs, events, reservations, panel,      her modül kendi klasöründe
  advisor, admin, system, me, statistics, …
  components/    ortak parçalar (AppShell: oturum ve veri, prefs: tema ve dil, ui: düğme, kart, pencere)
  lib/           Supabase çağrıları, zod şemaları, çeviri sözlüğü, dışa aktarım
  api/           attendance (yoklama), reports (PDF), calendar (takvim), push (bildirim), admin (hesap)
public/sw.js     tarayıcı bildirimlerini gösteren service worker
supabase_schema.sql       tablolar, RLS kuralları, fonksiyonlar, depolama
seed_data.example.sql     demo verisi
SRS_RAPORU_v1.1.md        yazılım gereksinim belgesi
```

</details>

<details>
<summary><b>Sayfalar ve erişim</b></summary>

| Yol | İçerik | Erişim |
| --- | --- | --- |
| `/` | Öne çıkanlar, sayılar, duyurular, yaklaşan etkinlikler | Herkes |
| `/clubs`, `/clubs/<kısa ad>` | Kulüpler, tanıtım videosu, üyelik ve kuruluş başvurusu | Herkes (başvuru için giriş) |
| `/events`, `/events/<numara>` | Liste, takvim, galeri, kayıt, değerlendirme | Herkes (kayıt için giriş) |
| `/announcements`, `/statistics`, `/guide` | Duyurular, istatistikler, yönerge özeti | Herkes |
| `/verify` | Katılım belgesi doğrulama | Herkes |
| `/me` | Kayıtlar, belgeler, kulüpler, profil ve veri ayarları | Giriş yapanlar |
| `/panel` | Kulüp takvimi, etkinlikler, görevler, kadro, karar defteri | Kulüp kadrosu |
| `/reservations` | Salon doluluğu, ekipman stoku, rezervasyon talebi | Komite başkanı ve üstü, danışman, SKS |
| `/advisor` | Danışman onayları ve kulüpleri | Akademik danışman |
| `/admin` | Son onaylar, mekân ve stok, zimmet, kullanıcılar, raporlar, denetim kaydı | SKS, süper admin |
| `/system` | Sistem yönetimi: site görselleri, videoları ve metinleri, hesaplar, şifreler ve bütün kayıtlar | Süper admin |

</details>

## Kurulum

Node.js 20.9 veya üstü ve bir [Supabase](https://supabase.com) projesi gerekir.

**1. Projeyi indirin**

```bash
git clone https://github.com/NarimanHuseynv/kostu-base.git
cd kostu-base
npm install
```

**2. Veritabanını kurun**

Supabase'de SQL Editor'ı açıp `supabase_schema.sql` dosyasını çalıştırın. Dosya yeniden çalıştırılabilir ve var olan veriyi silmez.

**3. Bağlantı bilgilerini yazın**

Proje klasöründe `.env.local` adlı bir dosya oluşturun:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://PROJE.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=ANAHTAR
```

**4. Demo verisini yükleyin (isteğe bağlı)**

`seed_data.example.sql` dosyasını `seed_data.sql` adıyla kopyalayın, baştaki `demo_sifre` değerine kendi şifrenizi yazıp SQL Editor'da çalıştırın. Her rol için hazır hesapların listesi dosyanın başındadır.

**5. Çalıştırın**

```bash
npm run dev
```

Portal <http://localhost:3000> adresinde açılır.

<details>
<summary><b>İlk süper admin</b></summary>

Portala okul e-postasıyla kayıt olun, ardından SQL Editor'da çalıştırın:

```sql
update public.profiles set global_role = 'super_admin' where email = 'ADRESINIZ@kocaelisaglik.edu.tr';
```

SKS yetkilileri, danışmanlar ve öteki hesaplar bundan sonra menüdeki "Sistem yönetimi" sayfasından açılır. Hesap açmak ve şifre vermek için `.env.local` dosyasına Supabase'in servis anahtarını da ekleyin (Project Settings > API Keys):

```bash
SUPABASE_SERVICE_ROLE_KEY=GIZLI_ANAHTAR
```

Bu anahtar bütün yetki kurallarını aşar. Depoya göndermeyin ve adının başına `NEXT_PUBLIC_` yazmayın.

</details>

<details>
<summary><b>Tarayıcı bildirimleri ve öteki ayarlar</b></summary>

Bildirim anahtarları yoksa portal çalışır, yalnızca tarayıcı bildirimi kapalı kalır. Anahtar çifti `npx web-push generate-vapid-keys` komutuyla üretilir.

| Değişken | Açıklama |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Yayındaki adres; site haritası ve paylaşım kartları için |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Üretilen anahtar çifti |
| `VAPID_SUBJECT` | `mailto:` ile başlayan iletişim adresi |
| `PUSH_DISPATCH_SECRET` | Kendi seçtiğiniz uzun, rastgele değer |
| `SUPABASE_SERVICE_ROLE_KEY` | Süper adminin hesap açması ve şifre vermesi için; yalnızca sunucuda durur |

`PUSH_DISPATCH_SECRET` değerini veritabanına da yazın:

```sql
insert into private.app_secrets (key, value) values ('push_dispatch', 'AYNI_DEGER')
on conflict (key) do update set value = excluded.value;
```

Kamera ve tarayıcı bildirimi HTTPS veya localhost ister.

</details>

| Komut | İşi |
| --- | --- |
| `npm run dev` | Geliştirme sunucusu |
| `npm run build`, `npm start` | Derleme ve yayın sunucusu |
| `npm run lint`, `npm run format` | Kod denetimi ve biçimlendirme |

## Belgeler

- [Yazılım gereksinim belgesi (SRS v1.1)](SRS_RAPORU_v1.1.md): işlevler, yetki matrisi, kullanım senaryoları, güvenlik kuralları ve diyagramlar

## English

**KOSTÜ Base** is a management portal for student clubs and campus events at Kocaeli Health and Technology University (KOSTÜ), Türkiye. It covers club applications, two-step event approval by the academic advisor and the Health, Culture and Sports office (SKS), event registration with shuttle seats and waiting lists, attendance with a QR code that changes every 20 seconds, PDF certificates that anyone can verify, and room and equipment booking. A super admin can change the site's images, background videos, texts and contact details, create accounts, set passwords and edit or delete any record from the browser.

The interface is available in Turkish, Azerbaijani, English and Russian, in light and dark themes. It is built with Next.js 16, React 19, TypeScript, Tailwind CSS 4 and Supabase. Clients never write to tables directly: every write goes through a database function that checks the caller's role, and row level security filters every read.

The live site is at [kostu-base-pi.vercel.app](https://kostu-base-pi.vercel.app). To run it yourself, execute `supabase_schema.sql` in the Supabase SQL Editor, put your project URL and publishable key in `.env.local`, then run `npm install` and `npm run dev`.

## Geliştirici

**Nariman Hüseynov** – Geliştirici / Developer

[![GitHub: NarimanHuseynv](docs/rozet/github.svg)](https://github.com/NarimanHuseynv)

<sub>Bu bir öğrenci projesidir, üniversitenin resmî ürünü değildir. KOSTÜ adı, logosu, kampüs fotoğrafları ve tanıtım videoları Kocaeli Sağlık ve Teknoloji Üniversitesi'ne aittir. Ekran görüntülerindeki hesaplar ve kayıtlar demo verisidir.</sub>
