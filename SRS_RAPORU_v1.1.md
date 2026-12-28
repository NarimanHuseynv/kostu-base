# KOSTÜ BASE: Kampüs Kulüp ve Ortak Alan Yönetim Portalı

**Yazılım Gereksinim Belirtimi (Software Requirements Specification, SRS)**

| Bilgi | Değer |
| --- | --- |
| Sürüm | 1.1.3 |
| Tarih | 28 Aralık 2026 |
| Önceki sürüm | 1.0 (`SRS_RAPORU.pdf`) |
| Kurum | Kocaeli Sağlık ve Teknoloji Üniversitesi, Mühendislik ve Doğa Bilimleri Fakültesi, Yazılım Mühendisliği |
| Ders | YZM319 Web Programlama, 2026-2027 dönem projesi |
| Kapak bilgileri | Proje ekibi ve öğretim üyesi v1.0 kapağındaki gibidir, bu revizyonda değişmemiştir |

Bu belge v1.0'ın tamamını, değişikliklerle birlikte içerir. İşaretsiz maddeler v1.0 ile aynıdır.

- **[YENİ]**: bu sürümde eklenen madde
- **[DEĞİŞTİ]**: bu sürümde güncellenen madde

## Revizyon özeti

| Konu | Eklenen maddeler | Değişen maddeler |
| --- | --- | --- |
| Akademik danışman rolü ve iki aşamalı onay | FG-17, 4.5 | 1.2, 2.2, 2.3, FG-02, FG-03, FG-04, FG-15, 3.3.1, 4.1, 4.4 |
| Komite rolleri ve görev panosu | FG-18 | 2.3, FG-10, FG-11, 3.4 |
| PDF katılım belgesi ve QR ile doğrulama | FG-19, FG-20, 3.3.6, TR-06 | 1.2, 2.2, 2.3, 4.2 |
| Dört dil desteği (TR, AZ, EN, RU) | FG-21 | 3.1.1, 3.5.5 |
| Açık ve koyu tema | FG-22 | 3.1.1, 3.5.3 |
| Ctrl+K ile portal içi arama | FG-23 | 2.2, 3.1.1 |
| Etkinlik ve kulüp videosu | FG-24, 3.3.8, TR-10 | 2.4, 3.1.3, 3.4 |
| Duyuru görseli | FG-25 | 2.4, 3.4 |
| SKS kullanıcı yönetimi | FG-26, 3.3.7, TR-08, TR-09 | 2.3, 3.4 |
| Veritabanı güvenlik kuralları | 3.8.1 - 3.8.6, TR-07, TR-11, TR-12 | FG-10, FG-13, 3.3.3, 3.5.4, 3.7, 3.8 |
| Destekleyici işlevler | FG-27 | 2.2, 3.1.4, 3.9 |
| Süper admin ve sistem yönetimi (1.1.1) | FG-28, 3.3.9, TR-13, TR-14 | 2.1, 2.3, FG-02, FG-26, 3.4, 3.8, 4.1 |
| Site görünümünün yönetimi (1.1.2) | 3.3.10, TR-15 | 1.2, 2.2, 2.3, FG-02, FG-28, 3.3.9, 3.4, 3.8, 4.1 |
| Ana sayfa arka plan videosu, giriş ve çıkış geçişi (1.1.3) | FG-29 | 2.2, 3.1.1, 3.1.3, FG-02, FG-28, 3.4, 3.5.1, 3.5.3 |

---

## 1. GİRİŞ

### 1.1 Amaç

Bu dokümanın amacı; Kocaeli Sağlık ve Teknoloji Üniversitesi (KOSTÜ) bünyesinde faaliyet gösteren öğrenci kulüplerinin, Sağlık, Kültür ve Spor Daire Başkanlığı (SKS) idari süreçlerinin, ortak alan ve demirbaş tahsislerinin ve kampüs içi etkinlik lojistiğinin tek çatı altında dijitalleştirilmesini sağlayacak olan KOSTÜ Base web platformunun yazılım mimarisini, fonksiyonel ve fonksiyonel olmayan gereksinimlerini, veri modellerini ve kısıtlamalarını IEEE 830 standartlarına uygun olarak ayrıntılı biçimde tanımlamaktır.

### 1.2 Kapsam [DEĞİŞTİ]

Geliştirilen KOSTÜ Base platformu;

- Dışa bağımlı, KVKK uyumsuz ve dağınık üçüncü taraf form servislerini (Google Forms vb.) ortadan kaldıran dahili bir Lojistik Destekli Katılım (RSVP) altyapısını,
- Dinamik QR kod doğrulama mekanizmasıyla sahte katılımları engelleyen etkinlik içi yoklama sistemini,
- Kampüsteki konferans salonları, amfiler ve açık stant alanları için saatlik bazda çakışma önleyici görsel rezervasyon çizelgesini,
- SKS bünyesinde bulunan taşınır demirbaşların (ses sistemi, telsiz mikrofon, stant masası vb.) etkinlik odaklı zaman damgalı zimmet ve iade döngüsünü,
- Yeni kulüp kurulumu, resmi evrak (Tüzük PDF vb.) incelemesi ve dönem sonu faaliyet raporlamasını kapsayan, akademik danışman ön onayı ve SKS son onayından oluşan iki aşamalı onay boru hattını (pipeline) **[DEĞİŞTİ]**,
- Kulüp içi komite yapısını ve komite görev panosunu **[YENİ]**,
- Yoklamaya dayalı, karekodlu PDF katılım belgesini ve belgenin herkese açık doğrulama sayfasını **[YENİ]**,
- Etkinlik ve kulüpler için YouTube ve Instagram videosunu, duyurular için görseli **[YENİ]**,
- Türkçe, Azerbaycanca, İngilizce ve Rusça arayüzü, açık ve koyu temayı ve portal içi aramayı **[YENİ]**,
- SKS'nin kullanıcı arama, rol atama ve hesap kapatma ekranını **[YENİ]**,
- Süper adminin site görünümünü, hesapları ve bütün kayıtları yönettiği sistem yönetimi ekranını **[YENİ]** içerir.

**Kapsam dışı:** Üniversitenin Öğrenci İşleri Bilgi Sistemi (ÖBS) not altyapısına doğrudan veri yazma, kampüs fiziki geçiş turnikelerine donanımsal doğrudan entegrasyon ve portala video dosyası yükleme **[YENİ]** bu aşamada sistem kapsamı dışındadır.

### 1.3 Tanımlar ve kısaltmalar [DEĞİŞTİ]

- **Fonksiyonel Gereksinim (Functional Requirement):** Sistemin doğrudan yerine getirmesi gereken işlevsel görevler, hesaplamalar, veri işleme süreçleri ve kullanıcı etkileşimleridir.
- **Fonksiyonel Olmayan Gereksinim (Non-Functional Requirement):** Sistemin işlevlerini icra ederken uymak zorunda olduğu kalite kriterleri, güvenlik standartları, performans eşikleri, ölçeklenebilirlik ve güvenilirlik kıstaslarıdır.
- **SKS:** Kocaeli Sağlık ve Teknoloji Üniversitesi Sağlık, Kültür ve Spor Daire Başkanlığı.
- **RBAC (Role-Based Access Control):** Kullanıcıların sistem üzerindeki erişim ve aksiyon sınırlarını rollerine göre kısıtlayan yetkilendirme modeli.
- **RSVP (Répondez s'il vous plaît):** Etkinlik katılım teyit mekanizması.
- **RLS (Row Level Security):** PostgreSQL seviyesinde, kullanıcı kimliğine bağlı olarak tablodaki satır bazlı veri erişimini ve manipülasyonunu izole eden güvenlik katmanı.
- **Waitlist (Yedek Liste):** Maksimum kontenjanı dolan etkinliklerde, asil katılımcı iptalleri doğrultusunda sıradaki öğrenciyi otomatik asil kadroya geçiren kuyruk mekanizması.
- **Akademik Danışman [YENİ]:** Kulübe atanan öğretim elemanı. Kulüp başvurusunu ve etkinlik taleplerini SKS'den önce inceler.
- **Süper Admin [YENİ]:** SKS yetkilerinin tamamını ve sistem yönetimi ekranını taşıyan en üst kurumsal rol.
- **Komite [YENİ]:** Kulüp içinde belirli bir işten sorumlu ekip. Bir komite başkanı ve üyeleri vardır.
- **RPC / SECURITY DEFINER fonksiyonu [YENİ]:** İstemcinin çağırdığı, yetki denetimini kendi içinde yapan veritabanı fonksiyonu.
- **HMAC-SHA256 [YENİ]:** Gizli anahtarla üretilen, anahtar bilinmeden taklit edilemeyen imza. Yoklama kodunda ve katılım belgesinde kullanılır.
- **CSP (Content Security Policy) [YENİ]:** Tarayıcının hangi kaynaklardan içerik yükleyebileceğini sınırlayan güvenlik başlığı.

### 1.4 Referanslar [DEĞİŞTİ]

- IEEE Std 830-1998: IEEE Recommended Practice for Software Requirements Specifications, IEEE Computer Society, 1998.
- T.C. 6698 Sayılı Kişisel Verilerin Korunması Kanunu (KVKK): Resmî Gazete, Sayı: 29677, 2016.
- KOSTÜ Öğrenci Kulüpleri Kuruluş ve İşleyiş Yönergesi: Kocaeli Sağlık ve Teknoloji Üniversitesi Sağlık, Kültür ve Spor Daire Başkanlığı Mevzuatı, <https://www.kocaelisaglik.edu.tr>
- Kocaeli Üniversitesi Öğrenci Kulüpleri Portalı (Benchmark Sistemi): <https://okuk.kocaeli.edu.tr/clubs>
- RFC 5545: Internet Calendaring and Scheduling Core Object Specification (iCalendar), IETF, 2009, <https://datatracker.ietf.org/doc/html/rfc5545>
- PostgreSQL Documentation: Row Level Security (RLS) & Range Types with GiST Indexes, <https://www.postgresql.org/docs/current/ddl-rowsecurity.html>
- Supabase Documentation: Architecture, Authentication & GoTrue Engine Specification, <https://supabase.com/docs>
- RFC 2104: HMAC, Keyed-Hashing for Message Authentication, IETF, 1997, <https://datatracker.ietf.org/doc/html/rfc2104> **[YENİ]**
- Web Content Accessibility Guidelines (WCAG) 2.1, W3C, 2018, <https://www.w3.org/TR/WCAG21/> **[YENİ]**

### 1.5 Genel bakış

Dokümanın ikinci bölümünde ürünün genel perspektifi, kullanıcı özellikleri ve sistem kısıtları açıklanmaktadır. Üçüncü bölümde dış arabirimler, detaylı fonksiyonel gereksinimler, işlevsel olmayan gereksinimler ve kullanım senaryoları (use case) teknik derinlikle ele alınmaktadır. Dördüncü bölümde analiz diyagramları, beşinci bölümde ise değişiklik yönetimi ilkeleri ve revizyon geçmişi yer almaktadır.

---

## 2. GENEL AÇIKLAMA

### 2.1 Ürün perspektifi [DEĞİŞTİ]

KOSTÜ Base, bağımsız bir web tabanlı SaaS kampüs portalı olarak çalışır. İstemci tarafı Next.js tabanlı SPA/SSR hibrit yapısıdır; arka plan bulut tabanlı ilişkisel veritabanı (PostgreSQL / Supabase) üzerindedir. Okuma işlemleri RLS ile süzülen RESTful uçlardan, yazma işlemleri yetki denetimli veritabanı fonksiyonlarından (RPC) geçer. QR yoklama, PDF belge, takvim aboneliği ve tarayıcı bildirimi için Next.js sunucu uçları kullanılır; bu uçlar kullanıcının kendi oturum belirteciyle çalışır. Tek istisna hesap açma ve şifre verme ucudur (FG-28): RLS kurallarını aşan servis anahtarını, veritabanı süper admin yetkisini doğruladıktan sonra ve yalnızca sunucuda kullanır.

**Mimaride kimlik yönetimi kararı (Keycloak yerine neden Supabase Auth?):**

1. **Kaynak ve Barındırma Verimliliği:** Keycloak, bağımsız bir JVM (Java Virtual Machine) konteyneri gerektirir; minimum 1.5 - 2 GB RAM tüketir ve ayrı bir veritabanı örneği ile cluster altyapısı talep eder. Supabase Auth ise doğrudan projenin ana PostgreSQL veritabanı motoru içerisine gömülü (GoTrue engine) çalışır; sıfır ek bellek maliyeti ve sunucusuz (serverless) mimari sağlar.
2. **PostgreSQL RLS (Row Level Security) Doğal Entegrasyonu:** Supabase Auth, oturum açmış kullanıcının JWT belirtecini doğrudan veritabanı oturumuna taşır (`auth.uid()`). Bu sayede uygulama kodunda ekstra ara katman yazılımlarına gerek kalmadan, tablo satırları doğrudan veritabanı motoru seviyesinde rol bazlı kilitlenir.
3. **Regex Tabanlı E-posta Kısıtlaması:** `@kocaelisaglik.edu.tr` ve `@ogrenci.kocaelisaglik.edu.tr` uzantılı kurumsal e-posta kontrolü, kayıt anında çalışan veritabanı tetikleyicisi ve tablo kısıtı ile doğrudan veritabanı girişinde doğrulanır.
4. **Dağıtım (Deployment) Hızı:** 6. hafta canlı dağıtım takviminde Keycloak sunucu konfigürasyonu ve SSL/Reverse Proxy yönetimi zaman kaybı yaratacakken, Supabase baştan uca yönetilen (managed) üretim ortamı güvencesi sunar.

### 2.2 Ürün işlevleri [DEĞİŞTİ]

- Ziyaretçiler için genel kampüs vitrini, arşiv ve etkinlik görünürlüğü.
- Kurumsal e-posta (`@kocaelisaglik.edu.tr`) ile doğrulanmış kayıt ve profil yönetimi.
- Akademik danışman ve SKS onay zincirine bağlı dijital kulüp kuruluşu ve evrak takibi. **[DEĞİŞTİ]**
- Gidiş/dönüş bağımsız servis lojistiği ve yedek listeli yerleşik RSVP altyapısı.
- Dinamik zaman damgalı QR kod motoru ile fiziksel yoklama denetimi.
- Çakışma önleyici saatlik mekân rezervasyon matrisi.
- SKS demirbaş malzeme envanter, zimmet ve iade takip döngüsü.
- Doğrulanmış katılımcılara açık moderasyonlu değerlendirme sistemi.
- Komiteler ve görev panosu. **[YENİ]**
- Karekodlu PDF katılım belgesi ve herkese açık belge doğrulama. **[YENİ]**
- Etkinlik ve kulüp videosu, duyuru görseli. **[YENİ]**
- Dört dilli arayüz, açık ve koyu tema, Ctrl+K araması. **[YENİ]**
- Ana sayfada kapatılabilen arka plan videosu. **[YENİ]**
- SKS kullanıcı yönetimi. **[YENİ]**
- Süper admin için sistem yönetimi: site görünümü, hesaplar ve bütün kayıtlar. **[YENİ]**
- Portal ve tarayıcı bildirimleri, etkinlik sonuç bildirimi, karar defteri, takvim aboneliği. **[YENİ]**

### 2.3 Kullanıcı özellikleri ve rol matrisi (RBAC) [DEĞİŞTİ]

v1.0'daki beş rol dokuza çıkarılmıştır. "Kulüp yöneticisi" rolü; başkan yardımcısı, komite başkanı ve komite üyesi olarak ayrılmış, akademik danışman ve süper admin eklenmiştir. Roller iki katmanda tutulur:

- **Kurumsal rol** (`profiles.global_role`): öğrenci, akademik danışman, SKS yetkilisi, süper admin.
- **Kulüp içi rol** (`club_members.role`): kulüp başkanı, başkan yardımcısı, komite başkanı, komite üyesi, üye. Bir öğrenci farklı kulüplerde farklı rollerde olabilir.

| Yetki / işlem alanı | Ziyaretçi | Öğrenci | Komite üyesi | Komite başkanı | Başkan yrd. | Kulüp başkanı | Akademik danışman | SKS | Süper admin |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| Kulüp vitrini, arşiv, duyuru ve arama | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Kulüp ve etkinlik yorumlarını okuma | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Katılım belgesi doğrulama **[YENİ]** | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Kulübe üyelik başvurusu / ayrılma | - | ✓ | ✓ | ✓ | ✓ | ✓ (1) | - | - | - |
| Etkinliğe RSVP kaydı ve servis seçimi | - | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| QR kod ile yoklama bildirimi | - | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Katıldığı etkinliğe yorum yazma | - | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Kendi katılım belgesini indirme **[YENİ]** | - | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Yeni kulüp açma başvurusu (PDF yükleme) | - | ✓ | ✓ | ✓ | ✓ | ✓ | - | - (2) | - (2) |
| Görev panosunu görme **[YENİ]** | - | - | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Atanan görevi teslim etme **[YENİ]** | - | - | ✓ | ✓ | ✓ | ✓ | - | - | - |
| Görev verme ve düzenleme **[YENİ]** | - | - | - | ✓ (3) | ✓ | ✓ | - | ✓ | ✓ |
| Etkinlik oluşturma, afiş, fotoğraf ve video ekleme | - | - | - | ✓ | ✓ | ✓ | - | ✓ | ✓ |
| Mekân ve ekipman rezervasyon talebi | - | - | - | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| QR yoklama başlatma | - | - | - | ✓ | ✓ | ✓ | - | ✓ | ✓ |
| Katılımcı ve servis listesini indirme | - | - | - | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Kulüp bilgileri, tanıtım videosu ve kulüp duyurusu | - | - | - | - | ✓ | ✓ | - | ✓ | ✓ |
| Komite kurma ve düzenleme **[YENİ]** | - | - | - | - | ✓ | ✓ | - | ✓ | ✓ |
| Onay notu ve ret gerekçesini okuma **[YENİ]** | - | - | - | - | ✓ | ✓ | ✓ | ✓ | ✓ |
| Üye başvurusu onay / ret | - | - | - | - | - | ✓ | - | ✓ | ✓ |
| Gerekçeli üye ihracı ve yorum gizleme | - | - | - | - | - | ✓ | - | ✓ | ✓ |
| Kulüp içi rol ve komite atama | - | - | - | - | - | ✓ | - | ✓ | ✓ |
| Kulüp başkanlığı devri | - | - | - | - | - | ✓ | - | ✓ (4) | ✓ (4) |
| Kulüp başvurusu ve etkinlik ön onayı **[YENİ]** | - | - | - | - | - | - | ✓ | - | - |
| Kulüp başvurusu ve etkinlik son onayı / revizyon | - | - | - | - | - | - | - | ✓ | ✓ |
| Salon ve ekipman tahsis onayı / zimmet | - | - | - | - | - | - | - | ✓ | ✓ |
| Genel duyuru yayınlama | - | - | - | - | - | - | - | ✓ | ✓ |
| Kullanıcı arama, kurumsal rol, hesap kapatma **[YENİ]** | - | - | - | - | - | - | - | ✓ | ✓ |
| Üye hareketleri denetim izi (Audit Log) | - | - | - | - | - | - | - | ✓ | ✓ |
| Hesap açma ve silme, şifre verme, SKS hesaplarını yönetme **[YENİ]** | - | - | - | - | - | - | - | - | ✓ |
| Bütün kayıtları onaysız düzeltme ve kalıcı olarak silme **[YENİ]** | - | - | - | - | - | - | - | - | ✓ |
| Katılım belgesini sonradan verme ve geri alma **[YENİ]** | - | - | - | - | - | - | - | - | ✓ |
| Site görsellerini, metinlerini, iletişim bilgilerini ve listeleri değiştirme **[YENİ]** | - | - | - | - | - | - | - | - | ✓ |

1. Kulüp başkanı kendi kulübünden ancak başkanlığı devrettikten sonra ayrılabilir (TR-04).
2. SKS başvuru yapmaz; kulübü doğrudan açabilir.
3. Yalnızca kendi komitesinin görevleri.
4. Başkan devir yapamıyorsa (mezuniyet, kayıt dondurma vb.) yeni başkanı SKS atar.

Akademik danışmanın yetkileri yalnızca danışmanı olduğu kulüpler için geçerlidir. Süper admin kendi hesabını kapatamaz, silemez ve rolünü düşüremez (TR-09).

### 2.4 Genel sınırlamalar [DEĞİŞTİ]

- Sistem sadece `@kocaelisaglik.edu.tr` ve `@ogrenci.kocaelisaglik.edu.tr` e-posta alan adlarını kabul edecektir.
- Etkinlik kayıt iptalleri tek hak ile sınırlandırılmıştır; iptal edilen etkinliğe aynı kullanıcı tarafından yeniden kayıt olunamaz.
- Kulüp başkanları kulüpten doğrudan ayrılamaz; başkanlık rolünü yönetim kurulundaki bir üyeye devretmek zorundadır.
- Yüklenen dosya formatları etkinlik afişleri, galeri fotoğrafları ve duyuru görselleri için JPEG/PNG/WEBP (maksimum 5 MB), resmi tüzük evrakları için PDF (maksimum 15 MB), görev teslim dosyaları için belge, görsel veya arşiv (maksimum 10 MB) ile sınırlandırılmıştır. **[DEĞİŞTİ]**
- Video dosyası yüklenmez. Etkinlik ve kulüp başına en fazla bir YouTube ve bir Instagram bağlantısı eklenir. **[YENİ]**
- Bir etkinliğe en fazla 12 fotoğraf eklenebilir. **[YENİ]**
- Kullanıcıların yazdığı içerik (kulüp ve etkinlik adları, duyurular, yorumlar) ve PDF belgeler çevrilmez; yazıldığı dilde kalır. **[YENİ]**

### 2.5 Varsayımlar ve bağımlılıklar [DEĞİŞTİ]

- Kullanıcıların modern bir web tarayıcısına (Chrome 100+, Firefox 100+, Safari 15+, Edge 100+) ve internet bağlantısına sahip olduğu varsayılır.
- Yoklama esnasında öğrencilerin kamera donanımına sahip mobil cihazlar kullandığı varsayılır.
- Supabase bulut veritabanı servisinin %99.9 çalışma zamanı (uptime) sağladığı kabul edilmiştir.
- Kamera erişimi ve tarayıcı bildirimi HTTPS gerektirir. **[YENİ]**
- Instagram videosunun portal içinde oynaması, gönderinin herkese açık olmasına ve Instagram'ın gömmeye izin vermesine bağlıdır. **[YENİ]**

---

## 3. ÖZEL GEREKSİNİMLER

### 3.1 Dış arabirim gereksinimleri

#### 3.1.1 Kullanıcı arayüzleri [DEĞİŞTİ]

Tailwind CSS kullanılarak Responsive (mobil öncelikli, mobile first) arayüzler geliştirilir. Grid ve Flexbox altyapısıyla 360px mobil ekranlardan 4K monitörlere kadar esnek görüntüleme sağlanır. Saatlik rezervasyonlar için zaman çizelgesi kartları, kontenjan takibi için Tailwind progress-bar bileşenleri ve form adımları için modal/dialog pencereleri kullanılır.

- Üst çubukta dil ve tema seçimi, ana sayfada ayrıca arka plan videosu düğmesi bulunur; seçimler sonraki ziyarette hatırlanır (FG-21, FG-22, FG-29). **[YENİ]**
- Bütün renkler tek bir değişken kümesinden gelir; açık ve koyu tema bu değişkenlerin iki değeridir. **[YENİ]**
- Arama penceresi `Ctrl+K` (macOS'ta `Cmd+K`) veya `/`, kısayol listesi `?` tuşuyla açılır (FG-23). **[YENİ]**

#### 3.1.2 Donanım arabirimleri

Özel bir fiziksel sunucu donanımı gerektirmez; sistem Vercel Edge Network üzerinde sunucusuz (serverless) barındırılacaktır. İstemci tarafında QR yoklama taraması için standart cihaz arka kamerası arabirimi kullanılacaktır.

#### 3.1.3 Yazılım arabirimleri ve kullanılan kütüphaneler [DEĞİŞTİ]

- **Next.js 16 & React 19:** İstemci ve sunucu tarafı render (SSR/CSR) motoru. (v1.0: Next.js 14+, React 18+)
- **TypeScript 5 & Tailwind CSS 4:** Tip denetimi ve arayüz stilleri.
- **Supabase Client SDK (`@supabase/supabase-js`):** Veritabanı sorguları, kimlik doğrulama, depolama (Storage) ve canlı güncelleme (Realtime).
- **Zod 4:** Form girdilerinin istemci tarafındaki şema denetimi.
- **QR Kod Motoru:** Yoklama ekranında QR üretimi için `qrcode.react`; okuma/tarama için HTML5 Canvas tabanlı `html5-qrcode`.
- **Takvim Dışa Aktarım Arabirimi:** RFC 5545 standartlarında .ics takvim dosyası üretimi için `ics`.
- **PDF Çıktısı:** Faaliyet karnesi, sonuç bildirimi, zimmet tutanağı ve katılım belgesi için sunucu tarafında `@react-pdf/renderer`.
- **Tarayıcı Bildirimi:** `web-push` ve service worker. **[YENİ]**
- **İkon Seti:** Görsel arayüz bütünlüğü için `lucide-react`.
- **YouTube ve Instagram gömülü oynatıcıları:** `youtube-nocookie.com` ve `instagram.com` çerçeveleri; yalnızca kullanıcı oynat düğmesine basınca yüklenir. **[YENİ]**
- **Üniversitenin tanıtım videoları:** Ana sayfanın arka planında `kocaelisaglik.edu.tr` adresinden akar, portala kopyalanmaz (FG-29). **[YENİ]**

#### 3.1.4 İletişim arabirimleri [DEĞİŞTİ]

İstemci ile sunucu arasındaki tüm veri transferi HTTPS (TLS 1.3) üzerinden şifreli olarak RESTful JSON formatında gerçekleştirilir. Oturum açık sayfalardaki canlı güncellemeler WebSocket (WSS) üzerinden Supabase Realtime ile alınır; bağlantı kurulamazsa veriler dakikada bir yoklanır. **[YENİ]**

### 3.2 Fonksiyonel gereksinimler

- **FG-01: Kimlik Doğrulama ve Kayıt Kısıtı:** Sistem yalnızca `@kocaelisaglik.edu.tr` ve `@ogrenci.kocaelisaglik.edu.tr` uzantılı e-posta adreslerini kabul eder. Kayıt anında Ad, Soyad, Öğrenci No, Fakülte, Bölüm, Sınıf, E-posta ve Şifre zorunludur. Format dışı adresler arayüzde ve veritabanı kısıtında engellenir.
- **FG-02: Dinamik Rol Yönlendirmeli Tek Giriş Kapısı [DEĞİŞTİ]:** Kullanıcılar tek bir giriş ekranı üzerinden sisteme dahil olur. Arayüz, JWT yükündeki kurumsal role ve kulüp görevlerine göre kurulur: öğrenci profil menüsünü, kulüp kadrosu "Kulüp paneli", akademik danışman "Danışman paneli", SKS yetkilisi "SKS paneli" sekmesini, süper admin ayrıca girişte açılan "Sistem yönetimi" sayfasını görür. JWT yalnızca arayüz yönlendirmesi içindir; yetki her işlemde güncel veritabanı kaydından denetlenir, eski bir belirteç yetki kazandırmaz. Giriş ve çıkışta sayfa, yaklaşık yarım saniyelik bir geçiş ekranının arkasında değişir.
- **FG-03: Resmi Evrak Destekli Yeni Kulüp Başvurusu [DEĞİŞTİ]:** Öğrenci dijital kulüp kurulum başvurusu başlatır. Kulüp adı, vizyonu, kayıtlı akademik danışmanlar arasından seçilen danışman, kurucu yönetim listesi ve tüzük PDF belgesi (Supabase Storage `club-documents` sepeti) alınır. Durum `PENDING_ADVISOR` olarak işaretlenir. Bir öğrencinin sonuçlanmamış en fazla üç başvurusu olabilir.
- **FG-04: Başvuru Değerlendirme Boru Hattı [DEĞİŞTİ]:** Başvuruyu önce seçilen akademik danışman, onun onayından sonra (`PENDING_SKS`) SKS inceler. Her iki aşamada da Onayla, Reddet (gerekçe zorunlu) ve Revizyon İste (düzeltme açıklaması zorunlu, öğrenciye evrak güncelleme hakkı açılır) aksiyonları vardır. SKS onayıyla kulüp `ACTIVE` olur, başvuran öğrenci kulüp başkanı yapılır ve `president_id` alanına bağlanır. Revizyondan sonra başvuru yeniden danışman aşamasından başlar.
- **FG-05: Çift Yönlü Bağımsız Lojistik Destekli RSVP (Forms Katili):** Etkinliklere katılım platform üzerinden sağlanır. Öğrenci 'Katılıyorum' aksiyonunu başlattığında iki bağımsız parametreyi işaretler: 1. Gidiş Ulaşımı: [Servis / Kendi İmkânım], 2. Dönüş Ulaşımı: [Servis / Kendi İmkânım]. Katılım kaydı anlık olarak kulüp paneline işlenir.
- **FG-06: Dinamik Rota ve Servis Kalkış/Varış Tanımı:** Kulüp yöneticisi etkinlik açarken lojistik güzergâhı belirler. Alanlar: Gidiş Kalkış Noktası & Saati, Etkinlik Alanı Varış Noktası, Dönüş Kalkış & Bırakış Noktası. Katılımcı bu güzergâhı net olarak görerek servis biniş onayını verir.
- **FG-07: Zaman Çakışması Kontrol Motoru:** Öğrencinin aynı zaman diliminde iki farklı etkinliğe katılımı engellenir. Kulüp etkinlik oluştururken başlangıç ve tahmini dönüş saatini tanımlamak zorundadır. Öğrencinin seçtiği etkinliğin [start_time, end_time] aralığı, onaylanmış başka bir etkinlik kaydıyla kesişiyorsa sistem kaydı engeller.
- **FG-08: Otomatik Kuyruklu Yedek Liste (Waitlist):** Maksimum kontenjanı dolan etkinliklerde dinamik yedek sırası oluşturulur. Kontenjan dolduğunda buton 'Yedek Sırasına Gir' moduna geçer. Asil katılımcılardan biri iptal gerçekleştirdiğinde, sistem kuyruktaki ilk öğrenciyi otomatik asil listeye yükseltir ve profil durumunu CONFIRMED yapar.
- **FG-09: Onaylı İptal ve Tek Hak Güvenlik Kuralı:** Kontenjan işgalini engelleyen iptal politikası. İptal butonuna basıldığında onay modalı açılır: 'Kaydınızı iptal ettiğinizde yeriniz yedek katılımcıya devredilecek ve bu etkinliğe bir daha başvuramayacaksınız.' İptal onaylandığında öğrencinin durumu CANCELLED yapılır; aynı öğrenci o etkinliğe yeniden kayıt yaptıramaz.
- **FG-10: Zaman Damgalı Dinamik QR Yoklama Motoru [DEĞİŞTİ]:** Fiziksel katılımın hilesiz teyit edilmesi. Kulüp başkanı, başkan yardımcısı, komite başkanı veya SKS yoklamayı etkinliğin 30 dakika öncesi ile 30 dakika sonrası arasında başlatır. Ekrana, 20 saniye geçerli ve HMAC-SHA256 ile imzalı kod içeren dinamik QR yansıtılır; kod kendiliğinden yenilenir. Salondaki öğrenci kamerayla okuttuğunda sunucu imzayı, süreyi ve öğrencinin kaydını denetler; geçerliyse `attended = true` güncellenir. Süresi geçmiş ekran fotoğraflarıyla yapılan okumalar geçersiz sayılır.
- **FG-11: Çakışma Korumalı Mekân Tahsis Matrisi [DEĞİŞTİ]:** Konferans salonu, fuaye ve stant alanlarının saatlik rezervasyonu. Alan seçildiğinde sistem saatlik doluluk matrisini döner. Onaylanmış saatler kilitlidir. Talep edilen aralık veritabanında `tstzrange` tipinde çakışma kısıtına (`EXCLUDE USING gist`) tabi tutulur; mükerrer talep açılamaz. Modülü yalnızca kulüp başkanı, başkan yardımcısı, komite başkanı, akademik danışman ve SKS görür. Salon seçilmiş bir etkinlik SKS tarafından onaylandığında salon da aynı işlemde kilitlenir.
- **FG-12: SKS Demirbaş Zimmet ve İade Döngüsü:** Taşınır malzemelerin etkinlik bazlı takibi. Kulüp; telsiz mikrofon, taşınabilir hoparlör, stant masası gibi ekipmanları alış ve teslim saatleriyle talep eder. SKS malzeme çıkışında 'Teslim Edildi', etkinlik dönüşünde 'İade Alındı' butonuna basarak stok durumunu ve teslim tutanağını günceller.
- **FG-13: Doğrulanmış Katılımcı Yorum ve Moderasyon Sistemi [DEĞİŞTİ]:** Kulüp genel sayfasına tüm giriş yapmış öğrenciler yorum yazabilir. Spesifik bir etkinliğin altına değerlendirme yazabilmek için ise öğrencinin `attended = true` şartını sağlamış olması ve etkinliğin bitmiş olması zorunludur. Kulüp başkanı kendi sayfası altındaki hakaret/spam içerikleri kaldırabilir; kaldırılan içerik silinmez, gizlenir ve SKS tarafından görülebilir. On dakikada en fazla beş yorum yazılabilir.
- **FG-14: Gerekçeli Üye İhracı ve Denetim İzi (Audit Log):** Kulüp başkanı üyeyi çıkarırken hazır gerekçe (Devamsızlık, Tüzük İhlali, Pasif Durum, Diğer) ve detay açıklaması girer. İşlem SKS Admin panelindeki denetim günlüğüne zaman damgasıyla kaydedilir.
- **FG-15: Başkanlık Devir Mekanizması [DEĞİŞTİ]:** `president_id` sahibi kullanıcı kulüpten ayrılamaz veya hesabını kapatamaz. Yetkilerini yönetim ekibinde yer alan başka bir kullanıcıya devretmek zorundadır. Başkan devir yapamayacak durumdaysa yeni başkanı, danışman ayrıldıysa yeni danışmanı SKS atar.
- **FG-16: SKS Dönemlik Faaliyet ve Lojistik Çıktı Motoru:** Etkinlik bazlı servis biniş listeleri CSV/Excel formatında dışa aktarılır. Dönem sonunda kulübün tüm onaylı faaliyetlerini, katılımcı metriklerini ve salon kullanım oranlarını içeren infografik faaliyet karnesi PDF olarak üretilir.

**Bu sürümde eklenen fonksiyonel gereksinimler [YENİ]**

- **FG-17: Akademik Danışman Rolü ve İki Aşamalı Onay:** Her kulübün bir akademik danışmanı vardır. Danışman, kulüp başvurusunu ve etkinlik taleplerini SKS'den önce inceler; Onayla, Reddet veya Revizyon İste kararı verir. Ret ve revizyonda gerekçe zorunludur. Danışman kendi panelinden bekleyen talepleri, geçmiş kararlarını, kulübün üye ve etkinlik bilgilerini görür, kulübe bildirim gönderir ve kulüp adına mekân talep edebilir. Danışman onayı olmadan kulüp başvurusu ve etkinlik talebi SKS aşamasına geçmez; mekân ve ekipman talepleri doğrudan SKS'ye gider.
- **FG-18: Komite Yapısı ve Görev Panosu:** Kulüp başkanı veya yardımcısı komite kurar; başkan, üyeleri komitelere komite başkanı veya komite üyesi olarak atar. Görevler "Bekliyor", "Yapılıyor", "Teslim edildi" ve "Tamamlandı" sütunlu panoda izlenir. Komite başkanı yalnızca kendi komitesine görev verir ve teslimleri sonuçlandırır. Komite üyesi kendisine atanan görevi not veya dosya ile teslim eder. Son tarih, bağlı etkinliğin gününden sonra olamaz. Üyelikten ayrılan kişinin açık görevleri atanmamış duruma döner.
- **FG-19: Karekodlu PDF Katılım Belgesi:** Yoklaması alınmış katılımcı, etkinlik bitince belgesini PDF olarak indirir. Belgede ad soyad, kulüp, etkinlik adı, tarih, saat, yer, doğrulama kodu ve doğrulama sayfasını açan karekod bulunur. Doğrulama kodu, kayıt numarasının HMAC-SHA256 imzasından türetilir; ayrıca saklanmaz ve anahtar bilinmeden üretilemez. Kişi yalnızca kendi belgesini indirebilir.
- **FG-20: Belge Doğrulama:** `/verify` sayfası giriş gerektirmez. Karekod okutulduğunda veya kod yazıldığında belgenin geçerli olup olmadığı, etkinlik adı, kulüp ve tarih gösterilir. KVKK gereği katılımcının adı maskelenir (örnek: `A*** Y***`).
- **FG-21: Çok Dilli Arayüz:** Arayüz Türkçe, Azerbaycanca, İngilizce ve Rusça kullanılabilir. Dil üst çubuktan sayfa yenilenmeden değişir ve tarayıcıda saklanır. Tarih ve sayılar seçilen dilin biçimiyle gösterilir; form ve veritabanı hata mesajları da çevrilir. Çevirisi eksik bir arayüz metni derleme hatası verir, bu yüzden yayına çıkamaz.
- **FG-22: Açık ve Koyu Tema:** Kullanıcı seçim yapana kadar işletim sisteminin teması izlenir. Seçim saklanır ve ilk boyamadan önce uygulanır; sayfa açılırken yanlış tema görünmez. Açık olan öteki sekmeler de aynı anda güncellenir.
- **FG-23: Portal İçi Arama (Ctrl+K):** `Ctrl+K` veya `/` ile açılan tek kutudan sayfa, kulüp, etkinlik, duyuru ve rehber başlıkları aranır. Büyük/küçük harf ve Türkçe karakter farkı gözetilmez ("saglik" yazıldığında "Sağlık" bulunur). Sonuçlar ok tuşlarıyla gezilir, Enter ile açılır. Yalnızca kullanıcının görmeye yetkili olduğu sayfa ve kayıtlar listelenir.
- **FG-24: Etkinlik ve Kulüp Videosu:** Onaylı etkinliğe ve kulüp sayfasına birer YouTube (video veya Shorts) ve Instagram (gönderi veya Reels) bağlantısı eklenir; ikisi aynı anda dolu olabilir. Bağlantı yapıştırılınca tanınır ve tek biçime çevrilir; tanınmayan bağlantı hem arayüzde hem veritabanında reddedilir. Video portal içinde oynar ve her zaman kendi sitesinde de açılabilir. Instagram gömmeye izin vermezse ilgili video Instagram'da açılır. Oynat düğmesine basılana kadar ziyaretçinin tarayıcısından bu sitelere istek gitmez.
- **FG-25: Duyuru Görseli:** Kulüp duyurusuna (kulüp başkanı, yardımcısı, SKS) ve genel duyuruya (SKS) isteğe bağlı bir afiş veya fotoğraf eklenir. Dosya JPEG, PNG veya WEBP ve en fazla 5 MB olabilir.
- **FG-26: SKS Kullanıcı Yönetimi:** SKS panelindeki "Kullanıcılar" sekmesinde kişiler ad, öğrenci numarası, e-posta veya bölümle aranır; role ve hesap durumuna göre süzülür. Kişinin kurumsal rolü, kulüpleri ve kulüplerdeki görevi görülür. SKS kurumsal rolü değiştirebilir, hesabı nedenini yazarak kapatabilir ve yeniden açabilir. Kapatılan hesabın açık oturumları o anda sonlanır; üyelikleri ve kayıtları silinmez. SKS yetkilisi kendi rolünü ve hesabını bu ekrandan değiştiremez; süper admin hesaplarını yalnızca süper admin değiştirebilir. Bütün işlemler denetim izine yazılır.
- **FG-27: Destekleyici İşlevler:**
  - **Bildirimler:** Onay sonuçları, yedekten yükselme, görev ataması ve hatırlatmalar portal içinde, izin verilirse tarayıcı bildirimi olarak da iletilir.
  - **Etkinlik sonuç bildirimi:** Yönerge gereği (EK-6) biten etkinliğin sonuç bildirimi 15 iş günü içinde kulüp yönetimi tarafından verilir ve SKS tarafından incelenir.
  - **Karar defteri:** Genel kurul, yönetim kurulu ve denetim kurulu toplantılarının kararları kaydedilir.
  - **Takvim aboneliği:** Etkinlik takvimi harici takvim uygulamalarından abone olunabilen bir adresle sunulur.
- **FG-28: Süper Admin ve Sistem Yönetimi:** Menüdeki "Sistem yönetimi" sayfasını yalnızca süper admin görür; site görünümü ve bütün kayıtlar veritabanına girmeden buradan yönetilir.
  - **Site görünümü:** Ana sayfa ve giriş sayfası görselleri, ana sayfanın arka plan videoları, afişi olmayan etkinliğin görseli, logolar ve "Kampüsten" fotoğrafları değiştirilir. Arayüzdeki her metin dört dilde ayrı ayrı düzenlenir. Adres, telefon, e-posta ve resmî bağlantılar ile fakülte, kulüp kategorisi ve etkinlik türü listeleri güncellenir. Her ayar varsayılan değerine döndürülebilir. PDF belgelerinde resmî amblem kalır.
  - **Kısayollar:** Süper admin; ana sayfa, kulüp, etkinlik, duyuru ve rehber sayfalarındaki "Düzenle" bağlantısıyla ilgili kayda gider.
  - **Hesaplar:** Ad soyad, kurumsal e-posta, şifre ve başlangıç rolüyle hesap açılır; personelden öğrenci numarası istenmez, kişi hemen giriş yapabilir. SKS dahil başka hesapların rolü ve bilgileri değiştirilir, hesap kapatılır, açılır veya silinir, yeni şifre verilir. Yeni şifre verilince kişinin açık oturumları kapanır.
  - **Kayıtlar:** Kulüp, etkinlik, salon, ekipman, duyuru ve video kayıtları onaya gönderilmeden düzeltilir veya kalıcı olarak silinir; rezervasyonlar da silinebilir. Silinen kaydın dosyaları depodan da kaldırılır; kulüp, etkinlik, salon veya rezervasyon silinince ilgili kişilere bildirim gider.
  - **Katılım belgeleri:** Biten etkinliğin kesin kayıtlı katılımcısına belge verilir veya verilmiş belge geri alınır; geri alınan belgenin kodu doğrulama sayfasında geçersiz olur.
  - **Korumalar:** Süper admin kendi hesabını kapatamaz, silemez ve rolünü düşüremez. Kulüp başkanı veya danışman olan bir kişi, yerine başkası atanmadan silinemez. Kulüp ve hesap silme, kaydın adı yazılarak onaylanır. Bütün işlemler denetim izine yazılır; şifreler hiçbir kayıtta yer almaz.
- **FG-29: Ana Sayfa Arka Plan Videosu:** Ana sayfanın arkasında üniversitenin tanıtım videoları sessiz ve sırayla döner. Video varsayılan olarak açıktır; üst çubuktaki tek düğme videoyu kapatır ve sayfayı durağan görünümüne döndürür, seçim tarayıcıda saklanır. Video açılamazsa veya bağlantı kesilirse sayfa kendiliğinden durağan görünüme geçer. Telefon ve tablette video yalnızca üst bölümün arkasındadır. Süper admin listeye video ekler, sırasını değiştirir, video çıkarır veya varsayılan listeye döner; liste boşsa düğme de görünmez.

### 3.3 Kullanım durumları (Use Cases)

#### 3.3.1 Kullanım Durumu #1: Danışman ve SKS Onaylı Kulüp Başvuru ve Aktivasyon Akışı [DEĞİŞTİ]

**Aktörler:** Öğrenci, Akademik Danışman, SKS Admin, Sistem.
**Ön koşul:** Öğrencinin kurumsal e-posta ile oturum açmış olması.

**Ana akış:**

1. Öğrenci 'Kulüp Kurulum Başvurusu' ekranına girer.
2. Kulüp adı, amaç metni, akademik danışman ve kurucu yönetim kurulu numaralarını doldurur.
3. İmzalı Tüzük PDF dosyasını yükler ve formu onaylar.
4. Sistem başvuruyu `PENDING_ADVISOR` durumuyla kaydeder ve danışmana bildirim düşer.
5. Akademik danışman başvuruyu inceler ve 'Onayla' komutunu verir; durum `PENDING_SKS` olur ve SKS paneline bildirim düşer.
6. SKS Admin evrakı görüntüler, tüzük maddelerini inceler ve 'Onayla' komutunu verir.
7. Sistem veritabanında kulübü `ACTIVE` durumuna alır, başvuran öğrenciyi kulüp başkanı yapar ve `clubs.president_id` alanına bağlar. Kurucu listesindeki öğrenciler kadroya eklenir; portala henüz kayıtlı olmayanlar kayıt oldukları anda göreve başlar.
8. Kulüp vitrin sayfası anında herkese açık dizinde yayınlanır.

**İstisnai akış:** Danışman veya SKS evrakta eksik bulursa 'Revizyon İste' butonuna basar ve açıklama girer. Başvuru durumu `REVISION` olur; öğrenci evrakı günceller ve başvuru yeniden danışmana gider.

#### 3.3.2 Kullanım Durumu #2: Servis Lojistikli Etkinlik Katılımı (RSVP) ve Çakışma Denetimi

**Aktörler:** Kayıtlı Öğrenci, Sistem, Kulüp Yöneticisi.
**Ön koşul:** Öğrencinin oturum açmış olması, etkinliğin SKS onayından geçmiş olması.

**Ana akış:**

1. Öğrenci etkinlik detay sayfasındaki rota ve saat bilgilerini inceler, 'Katılıyorum' butonuna basar.
2. Açılan pencerede Gidiş Servisi: 'Evet', Dönüş Servisi: 'Kendi İmkânımla' seçeneklerini işaretler.
3. Sistem öğrencinin mevcut onaylı kayıtlarını tarayarak etkinlik saat aralığında başka bir kaydı olup olmadığını doğrular (Çakışma yok).
4. Sistem etkinlik kontenjanını kontrol eder (Kontenjan: 38/50).
5. Kayıt CONFIRMED statüsünde açılır; kulüp panelindeki gidiş servisi sayacı +1 artar.

**Alternatif akış:** Kontenjan doluysa öğrenci WAITLIST durumunda kuyruğa alınır.
**İstisnai akış:** Aynı saatte başka bir etkinlik varsa sistem işlemi reddeder ve uyarı verir.

#### 3.3.3 Kullanım Durumu #3: Dinamik QR Kod ile Yoklama Doğrulama [DEĞİŞTİ]

**Aktörler:** Etkinlik yöneticisi (kulüp başkanı, başkan yardımcısı, komite başkanı veya SKS), Katılımcı Öğrenci, Sistem.
**Ön koşul:** Etkinliğin başlamasına en fazla 30 dakika kalmış olması, öğrencinin etkinliğe ön kaydının bulunması.

**Ana akış:**

1. Yönetici amfideki projeksiyona bağlı bilgisayardan yoklama ekranını açar.
2. Sistem 20 saniyelik geçerliliğe sahip, HMAC-SHA256 ile imzalı bir kod içeren QR üretir ve ekranda gösterir.
3. Öğrenci cep telefonu kamerasıyla QR kodu taratır.
4. Cihazdaki oturum belirteci ile QR kodu sunucuya iletilir (`/api/attendance/verify`).
5. Sunucu imzayı, zaman damgasını, öğrencinin ön kaydını ve daha önce yoklama vermediğini doğrular.
6. Ekranda yoklamanın alındığı mesajı çıkar; veritabanında `attended = true` mühürlenir.
7. Yönetici ekranındaki canlı yoklama sayacı anlık güncellenir.

**İstisnai akış:** Süresi dolmuş QR okutulursa sunucu 400 `TOKEN_EXPIRED` döner ve hata uyarısı verilir. Yedek listedeki öğrenci yoklama veremez.

#### 3.3.4 Kullanım Durumu #4: Etkinlik Kayıt İptali ve Yedek Listenin Otomatik Kaydırılması

**Aktörler:** Asil Katılımcı Öğrenci, Yedek Sırasındaki Öğrenci, Sistem.
**Ön koşul:** Asil listedeki öğrencinin onaylı kaydının bulunması, yedek listesinde bekleyen en az bir öğrencinin olması.

**Ana akış:**

1. Asil öğrenci profilindeki 'Kayıtlı Etkinliklerim' sekmesinden 'Kaydı İptal Et' butonuna basar.
2. Sistem ekrana tek hak kaybı uyarısını içeren onay modalını getirir.
3. Öğrenci iptali onaylar; durumu CANCELLED yapılır ve tekrar başvuru yapması veritabanında engellenir.
4. Sistem yedek listesinde ilk sırada bekleyen öğrenciyi tespit eder.
5. Sıradaki öğrencinin durumunu CONFIRMED olarak günceller; asil kontenjan sayısını korur.
6. Yeni asil öğrencinin paneline bilgilendirme yansıtılır.

#### 3.3.5 Kullanım Durumu #5: Mekân ve Demirbaş Malzeme Çakışmasız Rezervasyonu

**Aktörler:** Kulüp Yöneticisi, SKS Admin, Sistem.
**Ön koşul:** Kulübün aktif statüde olması.

**Ana akış:**

1. Kulüp yöneticisi 'Ortak Alan & Ekipman Talebi' ekranına girer.
2. Alan olarak 'Merkez Konferans Salonu'nu, tarih ve saat olarak '14 Kasım 13:00 - 17:00' aralığını seçer.
3. Ekipman listesinden: 2 Adet Telsiz Mikrofon, 1 Adet Seyyar Ses Sistemi işaretler.
4. Sistem mekânın o saatte boş olduğunu ve depodaki telsiz mikrofon stok adetinin yeterli olduğunu doğrular; talebi `PENDING_SKS` olarak kaydeder.
5. SKS yetkilisi panelinde talebi görür ve onaylar. Mekân saat aralığı o gün için diğer kulüplere kilitlenir.
6. Etkinlik günü SKS memuru malzeme çıkışını yaparak panelden zimmet işlemini tamamlar.
7. Etkinlik bitiminde malzeme teslim edildiğinde SKS 'İade Alındı' butonuna basar ve demirbaşlar genel stoka geri döner.

#### 3.3.6 Kullanım Durumu #6: Katılım Belgesi Alma ve Doğrulama [YENİ]

**Aktörler:** Katılımcı, Belgeyi İnceleyen Kişi (giriş gerekmez), Sistem.
**Ön koşul:** Katılımcının yoklamasının alınmış ve etkinliğin bitmiş olması.

**Ana akış:**

1. Katılımcı etkinlik sayfasındaki veya profilindeki kayıtlarında bulunan 'Katılım belgesi (PDF)' düğmesine basar.
2. Sistem yoklama kaydını ve bitiş saatini denetler, doğrulama kodunu imzalar ve karekodlu PDF'i üretir.
3. Belgeyi inceleyen kişi karekodu telefonuyla okutur veya `/verify` sayfasına kodu yazar.
4. Sistem imzayı yeniden hesaplar ve belgenin geçerli olduğunu etkinlik, kulüp, tarih ve maskeli adla gösterir.

**İstisnai akış:** Kod değiştirilmişse veya kayıt yoksa 'Bu kodla kayıtlı bir belge yok' uyarısı verilir.

#### 3.3.7 Kullanım Durumu #7: SKS Kullanıcı Yönetimi [YENİ]

**Aktörler:** SKS Admin, Sistem.
**Ön koşul:** SKS yetkilisi olarak oturum açılmış olması.

**Ana akış:**

1. SKS Admin 'Kullanıcılar' sekmesinde kişiyi ad, numara, e-posta veya bölümle arar.
2. Sistem kişinin kurumsal rolünü, kulüp görevlerini ve hesap durumunu listeler.
3. SKS Admin rolü değiştirir veya en az beş karakterlik bir neden yazarak hesabı kapatır.
4. Sistem değişikliği uygular; hesap kapatıldıysa kişinin açık oturumlarını sonlandırır.
5. İşlem, yapan kişi ve nedeniyle denetim izine kaydedilir.

**Alternatif akış:** Kapalı hesap aynı ekrandan yeniden açılır; kişinin üyelikleri ve kayıtları olduğu gibi durur.
**İstisnai akış:** SKS Admin kendi rolünü değiştirmeye veya kendi hesabını kapatmaya çalışırsa sistem işlemi reddeder.

#### 3.3.8 Kullanım Durumu #8: Etkinliğe Video Ekleme ve İzleme [YENİ]

**Aktörler:** Etkinlik Yöneticisi, Ziyaretçi, Sistem.
**Ön koşul:** Etkinliğin SKS onayından geçmiş olması.

**Ana akış:**

1. Yönetici 'Fotoğraf ve video' penceresinde YouTube ve/veya Instagram bağlantısını yapıştırır.
2. Sistem bağlantıdaki videoyu tanır, tek biçime çevirir ve kaydeder.
3. Ziyaretçi etkinlik sayfasında video kartını görür; bu aşamada video sitesine istek gitmez.
4. Ziyaretçi oynat düğmesine basar; video portal içinde açılır.

**Alternatif akış:** Instagram gömmeye izin vermiyorsa bağlantı ilgili videoyu Instagram'da açar.
**İstisnai akış:** Profil, hikâye veya başka bir sitenin bağlantısı yapıştırılırsa sistem hangi tür bağlantının beklendiğini yazar ve kaydetmez.

#### 3.3.9 Kullanım Durumu #9: Süper Adminin Hesap Açması [YENİ]

**Aktörler:** Süper Admin, Sistem.
**Ön koşul:** Süper admin olarak oturum açılmış ve sunucuda servis anahtarının tanımlanmış olması.

**Ana akış:**

1. Süper Admin 'Sistem yönetimi' sayfasının 'Kullanıcılar' sekmesinde 'Yeni hesap' düğmesine basar.
2. Ad soyad, kurumsal e-posta, şifre ve başlangıç rolünü girer.
3. Sunucu ucu, isteği yapanın kendi oturumuyla veritabanına süper admin yetkisini ve adresin uygunluğunu sorar.
4. Veritabanı onaylarsa sunucu servis anahtarıyla hesabı açar; kişinin adı ve rolü tek kullanımlık bir anahtarla profile işlenir.
5. İşlem denetim izine yazılır. Şifre kaydedilmez; kişiye süper admin iletir.

**İstisnai akış:** Okul dışı adres, kayıtlı e-posta veya öğrenci numarası ya da kolay tahmin edilen şifre girilirse hesap açılmaz ve nedeni yazılır.

#### 3.3.10 Kullanım Durumu #10: Ana Sayfa Görselinin Değiştirilmesi [YENİ]

**Aktörler:** Süper Admin, Ziyaretçi, Sistem.
**Ön koşul:** Süper admin olarak oturum açılmış olması.

**Ana akış:**

1. Süper Admin ana sayfadaki 'Düzenle' bağlantısına basar; 'Sistem yönetimi' sayfasının 'Görseller' sekmesi açılır.
2. 'Görseli değiştir' düğmesiyle yeni fotoğrafı seçer.
3. Sistem dosyayı depoya yükler, adresini site ayarına yazar ve daha önce yüklenmiş görseli depodan kaldırır.
4. İşlem denetim izine yazılır. Ziyaretçi, sayfayı açtığında yeni görseli görür.

**Alternatif akış:** 'Varsayılana dön' düğmesi portalın kendi görselini geri getirir.
**İstisnai akış:** Dosya JPEG, PNG veya WEBP değilse ya da 5 MB'tan büyükse yüklenmez, önceki görsel yayında kalır.

### 3.4 Sınıflar / nesneler [DEĞİŞTİ]

Veri modelinde temel nesneler şu ilişkilerle kurgulanmıştır:

- **Profiles (v1.0: Users):** Sistemdeki kullanıcıları tutar (`id`, `email`, `full_name`, `student_no`, `faculty`, `department`, `class_level`, `global_role`, `closed_at`, `closed_reason`). `global_role`: student, academic_advisor, sks_admin, super_admin. **[DEĞİŞTİ]**
- **Clubs:** Kulüp tüzel kişiliğini tutar (`id`, `name`, `slug`, `president_id` [FK->Profiles], `advisor_id` [FK->Profiles], `status`, `document_url`, `contact_email`, `socials`, `video_youtube`, `video_instagram`). **[DEĞİŞTİ]**
- **Committees [YENİ]:** Kulüp komitelerini tutar (`id`, `club_id`, `name`, `description`, `head_id`).
- **ClubMembers:** Kulüp üyelik ve yönetim kadrosunu tutar (`id`, `club_id`, `user_id`, `committee_id`, `role`, `status`, `joined_at`). `role`: president, vice_president, committee_head, committee_member, member. **[DEĞİŞTİ]**
- **Events:** Kulüp etkinliklerini tutar (`id`, `club_id`, `committee_id`, `title`, `start_time`, `end_time`, `quota`, `status`, `poster_url`, `gallery`, `video_youtube`, `video_instagram`). **[DEĞİŞTİ]**
- **EventRegistrations:** Katılımcı kayıtları ve lojistik tercihlerini tutar (`id`, `event_id`, `user_id`, `outbound_service`, `return_service`, `status`, `attended`, `attended_at`).
- **EventFeedback:** Doğrulanmış katılımcı değerlendirmelerini tutar (`id`, `event_id`, `user_id`, `comment`, `rating`, `hidden`).
- **Venues & Equipment:** Mekân ve demirbaş stok havuzunu tutar.
- **Reservations & ReservationEquipment (v1.0: VenueReservations):** Saatlik mekân ve zimmet kayıtlarını tutar.
- **EventReviews & ReservationReviews [YENİ]:** Danışman ve SKS kararlarını, notları ve gerekçeleri tutar. Yalnızca yetkili roller okur.
- **Announcements [YENİ]:** Genel ve kulüp duyurularını tutar (`id`, `club_id`, `title`, `body`, `image_url`, `pinned`, `expires_at`).
- **Tasks [YENİ]:** Komite görevlerini ve teslimlerini tutar (`id`, `club_id`, `committee_id`, `event_id`, `assignee_id`, `due_date`, `status`).
- **AuditLog [YENİ]:** İşlem yapan kişi, işlem, hedef ve zaman bilgisini tutar.
- **SiteSettings [YENİ]:** Süper adminin değiştirdiği görsel, video, metin, iletişim bilgisi ve listeleri tutar (`key`, `value`, `updated_at`). Kaydı olmayan ayar varsayılan değerini kullanır.
- **Destekleyici nesneler [YENİ]:** Notifications, PushSubscriptions, SksMessages, AdvisorNotes, ClubInvites, EventReports, ClubMeetings, ClubComments.

Katılım belgesi ayrı bir nesne değildir; yoklama kaydından istendiğinde üretilir.

### 3.5 İşlevsel olmayan gereksinimler

#### 3.5.1 Performans [DEĞİŞTİ]

Sayfa ilk yükleme süresi (FCP) 3G mobil ağlarda 1.8 saniyenin altında, masaüstü genişbant bağlantıda 0.8 saniyenin altında olmalıdır. RESTful API uç noktalarının okuma isteklerine dönüş süresi p95 düzeyinde 200 ms eşiğini aşmamalıdır. Eşzamanlı 150 yoklama doğrulaması 3 saniye içinde tamamlanmalıdır.

- Arka plan videosu sayfa yüklendikten sonra inmeye başlar; aynı anda en fazla iki video bellekte tutulur. **[YENİ]**

#### 3.5.2 Güvenilirlik

Canlı sistem dönemsel bazda %99.5 kesintisiz erişilebilirlikle çalışacaktır. Supabase managed altyapısı üzerinden Point-in-Time Recovery (PITR) ile günlük otomatik veri yedeklemesi sağlanacaktır.

#### 3.5.3 Kullanılabilirlik [DEĞİŞTİ]

WCAG 2.1 Level AA erişilebilirlik standartlarına uygun renk kontrastları ve semantik HTML5 etiketleri kullanılacaktır. Kritik işlemlerde en az 2 aşamalı doğrulama modalı uygulanacaktır.

- Kontrast koşulu açık ve koyu temanın ikisinde de, arka plan videosu oynarken de sağlanır. **[YENİ]**
- Cihazında hareketi azaltmayı seçmiş ziyaretçide giriş ve çıkış geçişi gösterilmez. **[YENİ]**
- Arama ve pencereler yalnızca klavyeyle kullanılabilir. **[YENİ]**
- Tek tuşla çalışan kısayollar kapatılabilir (WCAG 2.1.4). **[YENİ]**

#### 3.5.4 Güvenlik [DEĞİŞTİ]

Tüm PostgreSQL tablolarında Row Level Security (RLS) aktif tutulur. Form girdileri istemci tarafında Zod ile şematik kontrolden geçirilir, sunucuda SQL Injection ve XSS saldırılarına karşı denetlenir. API anahtarları yalnızca .env dosyasında saklanır. Veritabanı kuralları 3.8'de ayrıntılandırılmıştır.

- **HTTP güvenlik başlıkları [YENİ]:** CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` ve yalnızca kameraya izin veren `Permissions-Policy` uygulanır.
- **Çerçeve kısıtı [YENİ]:** Portal yalnızca YouTube ve Instagram oynatıcılarını çerçeve içinde açabilir; kendisi başka sitelerde çerçeveye alınamaz.
- **Hız sınırları [YENİ]:** On dakikada en fazla beş yorum, saatte en fazla beş SKS mesajı, onay bekleyen en fazla on üyelik ve üç kulüp başvurusu.
- **Kişisel veri [YENİ]:** E-posta adresleri herkese açık hiçbir görünümde yer almaz. Giriş yapmamış ziyaretçiye öğrenci adları kısaltılarak gösterilir (örnek: "Elif Ş."); kulüp başkanı ve sekreterinin adı açıktır.

#### 3.5.5 Sürdürülebilirlik [DEĞİŞTİ]

Next.js App Router yapısına uygun olarak modüller (`/clubs`, `/events`, `/reservations`, `/admin`, `/advisor`, `/panel`) izole klasörler halinde geliştirilir. ESLint ve Prettier kuralları uygulanır. Arayüz metinleri tek bir sözlük dosyasında tutulur; eksik çeviri tür denetiminde yakalanır. Veritabanı şeması tek dosyadır, yeniden çalıştırılabilir ve mevcut veriyi silmez.

#### 3.5.6 Taşınabilirlik

Chromium, Gecko ve WebKit tabanlı tüm modern masaüstü ve mobil tarayıcılarda piksel kaybı ve işlev bozulması olmaksızın çalışacaktır.

### 3.6 Ters gereksinimler (Negative Requirements) [DEĞİŞTİ]

- **TR-01:** Sistem, `@kocaelisaglik.edu.tr` veya `@ogrenci.kocaelisaglik.edu.tr` dışındaki genel e-posta sağlayıcılarıyla (gmail.com, hotmail.com vb.) kayıt işlemine asla izin vermemelidir.
- **TR-02:** Sistem, fiziksel yoklamada katılımı mühürlenmemiş (`attended = false`) veya etkinliğe kaydolmamış bir öğrencinin etkinlik altına değerlendirme yorumu girmesine asla izin vermemelidir.
- **TR-03:** Sistem, bir etkinlik kaydını kendi isteğiyle iptal eden bir öğrencinin aynı etkinliğe ikinci kez başvuru yapmasına asla izin vermemelidir.
- **TR-04:** Sistem, kulüp başkanlığı görevini başka bir üyeye devretmemiş bir kullanıcının kulüp yönetiminden ayrılmasına veya kulüp sayfasını kapatmasına asla izin vermemelidir.
- **TR-05:** Sistem, takvim üzerinde onaylanmış bir zaman dilimine sahip salona, ikinci bir kulübün aynı saat aralığı için rezervasyon onayı almasına asla izin vermemelidir (veritabanı seviyesinde kilitlenmelidir).
- **TR-06 [YENİ]:** Sistem, yoklaması alınmamış bir kişiye veya henüz bitmemiş bir etkinlik için katılım belgesi vermemelidir.
- **TR-07 [YENİ]:** Sistem, onay notlarını ve ret/revizyon gerekçelerini SKS, akademik danışman, kulüp başkanı ve başkan yardımcısı dışında kimseye göstermemelidir.
- **TR-08 [YENİ]:** Sistem, kapatılmış bir hesabın giriş yapmasına veya açık kalmış bir oturumla yazma işlemi yapmasına izin vermemelidir.
- **TR-09 [YENİ]:** Sistem, SKS yetkilisinin veya süper adminin kendi rolünü değiştirmesine ya da kendi hesabını yönetim ekranından kapatmasına izin vermemelidir.
- **TR-10 [YENİ]:** Sistem, kullanıcı oynat düğmesine basmadan ziyaretçinin tarayıcısından YouTube veya Instagram'a istek göndermemelidir.
- **TR-11 [YENİ]:** Sistem, bir kişinin hesap e-postasını herkese açık hiçbir sayfada göstermemeli ve kulübün iletişim adresi olarak yeni bir kişisel hesap adresinin yazılmasına izin vermemelidir.
- **TR-12 [YENİ]:** Sistem, istemcinin veritabanı tablolarına doğrudan yazmasına izin vermemelidir.
- **TR-13 [YENİ]:** Sistem, süper admin olmayan birinin süper admin rolü vermesine veya süper admin hesabını değiştirmesine izin vermemelidir.
- **TR-14 [YENİ]:** Sistem, servis anahtarını tarayıcıya gönderilen hiçbir dosyada, yanıtta veya hata mesajında bulundurmamalıdır.
- **TR-15 [YENİ]:** Sistem, süper admin dışında kimsenin site görsellerini, metinlerini, iletişim bilgilerini ve seçenek listelerini değiştirmesine izin vermemelidir.

### 3.7 Tasarım kısıtlamaları [DEĞİŞTİ]

Sistem istemci tarafında SPA dinamizmini, sunucu tarafında SEO ve ilk yükleme performansı için SSR ile birleştiren Next.js mimarisini kullanmak zorundadır. Veritabanı yönetiminde harici bir ORM yerine doğrudan SQL ve RLS kontrolü sağlamak amacıyla Supabase PostgREST istemcisi kullanılır. İş kuralları uygulama kodunda değil veritabanı fonksiyonlarında uygulanır; arayüzdeki denetimler yalnızca kullanıcıya erken bilgi vermek içindir. **[YENİ]**

### 3.8 Mantıksal veritabanı gereksinimleri [DEĞİŞTİ]

Silme operasyonlarında cascade yerine ON DELETE RESTRICT politikası uygulanarak bağlı etkinliklerin ve resmi evrakların yetkisiz silinmesi önlenir. Kalıcı silmeyi yalnızca süper adminin yetki denetimli fonksiyonu yapar ve bağlı kayıtları da birlikte kaldırır **[YENİ]**. Rezervasyon saatlerinin çakışmaması için PostgreSQL `btree_gist` eklentisi aktif edilir ve alan bazlı zaman aralığı kısıtları (`EXCLUDE USING gist`) oluşturulur.

#### 3.8.1 Okuma kuralları (RLS) [YENİ]

Uygulamanın 25 tablosunun tamamında RLS açıktır. Okuma yetkisi satır düzeyindedir. SKS'nin okuyabildiği her veriyi süper admin de okur:

| Veri | Okuyabilen |
| --- | --- |
| Aktif kulüpler, komiteler, aktif üyelikler, yayındaki etkinlikler, süresi dolmamış duyurular, gizlenmemiş yorumlar, site ayarları | Herkes |
| Profil satırı (e-posta, öğrenci numarası, bölüm) | Kişinin kendisi |
| Başvuru aşamasındaki kulüp ve tüzük belgesi | Başvuruyu yapan, seçilen danışman, SKS |
| Onay bekleyen etkinlik, görevler, karar defteri, kadro davetleri | Kulüp kadrosu, danışman, SKS |
| Danışman notları | Kulübün danışmanı, SKS |
| Onay notu, ret gerekçesi, etkinlik sonuç bildirimi | Kulüp başkanı, başkan yardımcısı, danışman, SKS |
| Etkinlik kayıtları | Kişinin kendisi, etkinliği yönetenler, danışman, SKS |
| Rezervasyonlar, mekân ve ekipman stoku | Komite başkanı, başkan yardımcısı, kulüp başkanı, danışman, SKS |
| SKS'ye gönderilen mesajlar | Kulüp başkanı, başkan yardımcısı, danışman, SKS |
| Bildirimler ve bildirim abonelikleri | Kişinin kendisi |
| Denetim izi | SKS |

Kulüp kadrosu ve katılımcı listeleri, öğrenci numarası ve bölüm içerdiğinden tablo okuması yerine yetki denetimli fonksiyonlarla verilir; bu listelerde e-posta bulunmaz.

#### 3.8.2 Yazma kuralları [YENİ]

- İstemcinin tablolar üzerinde ekleme, güncelleme ve silme izni yoktur. Bütün yazma işlemleri, rolü ve iş kuralını kendi içinde denetleyen `SECURITY DEFINER` fonksiyonlarından geçer.
- Fonksiyonların `search_path` değeri sabittir. Yalnızca açıkça listelenen fonksiyonlar istemciye açılır; iç fonksiyonlar çağrılamaz.
- Yetki, belirteçteki role değil güncel tabloya bakılarak denetlenir.
- Etkinlik kaydı ve kontenjan işlemleri satır kilidi ve kullanıcı başına işlem kilidiyle sıraya alınır; eşzamanlı istekler kontenjanı aşamaz.

#### 3.8.3 Bütünlük kısıtları [YENİ]

- Bir salonun kesişen saatlerinde yalnızca bir onaylı rezervasyon bulunabilir.
- Bir kulübün aynı anda tek başkanı olabilir.
- Bir kişinin bir etkinlikte tek kaydı ve tek değerlendirmesi olabilir.
- E-posta alan adı ve dokuz haneli öğrenci numarası biçimi tablo kısıtıyla denetlenir. Numaralı e-posta ile kayıtta öğrenci numarası e-postadan alınır; başkasının numarası yazılamaz.
- Video bağlantısının biçimi veritabanında ayrıca denetlenir.

#### 3.8.4 Kapatılan hesaplar [YENİ]

Kapatılan hesabın oturumları silinir ve girişi engellenir. Süresi dolmamış bir belirteç kalsa bile yetki fonksiyonları ve tablo tetikleyicileri bu hesabın işlemlerini durdurur.

#### 3.8.5 Gizli anahtarlar [YENİ]

QR ve belge imza anahtarı ile bildirim gönderim anahtarı, API'ye kapalı ayrı bir şemada (`private`) tutulur. İstemci bu değerleri hiçbir uçtan okuyamaz. Supabase servis anahtarı yalnızca sunucunun ortam değişkeninde durur ve yalnızca hesap açma ve şifre verme ucunda kullanılır.

#### 3.8.6 Dosya depolama ve denetim izi [YENİ]

| Sepet | İçerik | Sınır | Okuma |
| --- | --- | --- | --- |
| `club-media` | Afiş, galeri fotoğrafı, duyuru görseli, logo, site görselleri | 5 MB, JPEG/PNG/WEBP | Herkes |
| `club-documents` | Tüzük belgesi | 15 MB, PDF | Yükleyen, seçilen danışman, SKS |
| `task-files` | Görev teslim dosyası | 10 MB, belge/görsel/arşiv | Yükleyen, kulüp kadrosu, danışman, SKS |

Kullanıcı yalnızca kendi klasörüne dosya yükleyebilir; dosya silebilen tek rol süper admindir. Hesap açma ve silme, şifre verme, rol değişikliği, hesap kapatma, üye ihracı, onay, iptal ve site ayarı değişikliği gibi yönetim işlemleri denetim izine yazılır. Denetim izi arayüzden silinemez veya düzenlenemez; yalnızca hesabını kapatan veya hesabı silinen kişinin adı KVKK gereği anonimleştirilir.

### 3.9 Diğer gereksinimler [DEĞİŞTİ]

Sistem, üretilen tüm etkinlik takvim verilerini harici cihazlara uyumlu standart .ics (iCalendar) formatında sunar. Tek etkinlik dosya olarak indirilebilir; bütün etkinliklere veya tek bir kulübe takvim uygulamasından abone olunabilir. **[YENİ]**

---

## 4. ANALİZ MODELLERİ [DEĞİŞTİ]

v1.0'daki diyagramlar yeni roller ve onay aşamalarıyla güncellenmiştir. Diyagramlar Mermaid biçimindedir; GitHub'da doğrudan görüntülenir.

### 4.1 Use Case (Kullanım Senaryosu) diyagramı [DEĞİŞTİ]

Kesikli ok, rolün okun gösterdiği rolün yetkilerini de taşıdığını belirtir. Ayrıntılı yetkiler 2.3'teki matristedir.

```mermaid
flowchart LR
  B([Kulüp başkanı]) -.-> BY([Başkan yardımcısı])
  BY -.-> KB([Komite başkanı])
  KB -.-> KU([Komite üyesi])
  KU -.-> O([Öğrenci])
  O -.-> Z([Ziyaretçi])

  D([Akademik danışman])
  S([SKS yetkilisi])
  SA([Süper admin]) -.-> S

  subgraph P["KOSTÜ Base"]
    U1["Vitrin, arşiv ve arama"]
    U2["Katılım belgesi doğrulama"]
    U3["Etkinlik kaydı ve servis seçimi"]
    U4["QR ile yoklama ve katılım belgesi"]
    U5["Görev teslimi"]
    U6["Etkinlik açma, fotoğraf ve video"]
    U7["Mekân ve ekipman talebi"]
    U8["Kulüp bilgisi ve görselli duyuru"]
    U9["Üye kabulü, ihraç ve rol atama"]
    U10["Ön onay"]
    U11["Son onay ve zimmet"]
    U12["Kullanıcı yönetimi ve denetim izi"]
    U13["Site görünümü, hesap açma ve bütün kayıtlar"]
  end

  Z --> U1
  Z --> U2
  O --> U3
  O --> U4
  KU --> U5
  KB --> U6
  KB --> U7
  BY --> U8
  B --> U9
  D --> U7
  D --> U10
  S --> U11
  S --> U12
  SA --> U13
```

### 4.2 Sequence (Sekans) diyagramı [DEĞİŞTİ]

Dinamik QR kod tabanlı yoklama akışını ve yoklamadan sonra katılım belgesinin üretilmesini gösterir.

```mermaid
sequenceDiagram
  autonumber
  actor Y as Etkinlik yöneticisi
  actor O as Öğrenci
  participant W as Web arayüzü
  participant A as Next.js API
  participant V as Supabase DB

  Y->>W: Yoklamayı başlatır
  loop Kod süresi dolmadan yenilenir
    W->>A: POST /api/attendance/start
    A->>V: start_attendance
    V-->>A: HMAC imzalı kod (20 sn geçerli)
    A-->>W: Kod
    W-->>Y: Ekranda karekod
  end
  O->>W: Karekodu kamerayla okutur
  W->>A: POST /api/attendance/verify
  A->>V: verify_attendance
  V->>V: İmza, süre ve kayıt denetimi
  alt Kod geçerli
    V-->>A: attended = true
    A-->>W: Yoklama alındı
  else Kodun süresi dolmuş
    V-->>A: Hata
    A-->>W: 400 TOKEN_EXPIRED
  end
  Note over O,V: Etkinlik bittikten sonra
  O->>W: Katılım belgesini ister
  W->>A: GET /api/reports/certificate
  A->>V: event_certificate
  V-->>A: Belge bilgileri ve imzalı kod
  A-->>W: Karekodlu PDF
```

### 4.3 Aktivite diyagramı

Öğrencinin etkinliğe RSVP yapma sürecini; oturum kontrolü, saat çakışması, servis seçimi, kota denetimi ve otomatik yedek liste (Waitlist) dallanmalarıyla modeller.

```mermaid
flowchart TD
  A([Etkinlik sayfası]) --> B{"Oturum açık mı?"}
  B -- Hayır --> C["Giriş ekranı"]
  C --> B
  B -- Evet --> D{"Bu etkinliğin kaydını daha önce iptal etti mi?"}
  D -- Evet --> X([Reddedilir: tek hak kuralı])
  D -- Hayır --> E{"Aynı saatte başka kaydı var mı?"}
  E -- Evet --> Y([Reddedilir: zaman çakışması])
  E -- Hayır --> F["Gidiş ve dönüş servisini ayrı ayrı seçer"]
  F --> G{"Kontenjan dolu mu?"}
  G -- Evet --> H([Yedek liste: WAITLIST])
  G -- Hayır --> I{"Seçilen serviste yer var mı?"}
  I -- Hayır --> F
  I -- Evet --> J([Kesin kayıt: CONFIRMED])
  H -- Asil katılımcı iptal ederse --> J
```

### 4.4 Durum geçiş (State Transition) diyagramı: kulüp başvurusu [DEĞİŞTİ]

Yeni bir kulüp kurulum başvurusunun danışman incelemesi, SKS incelemesi, revizyon istemi, onay (Active), başkanlık devri ve idari kapatma aşamalarına kadar olan yaşam döngüsünü gösterir.

```mermaid
stateDiagram-v2
  [*] --> PENDING_ADVISOR: Başvuru gönderilir
  PENDING_ADVISOR --> PENDING_SKS: Danışman onaylar
  PENDING_ADVISOR --> REVISION: Danışman revizyon ister
  PENDING_ADVISOR --> REJECTED: Danışman reddeder
  PENDING_SKS --> ACTIVE: SKS onaylar
  PENDING_SKS --> REVISION: SKS revizyon ister
  PENDING_SKS --> REJECTED: SKS reddeder
  REVISION --> PENDING_ADVISOR: Düzeltilip yeniden gönderilir
  ACTIVE --> ACTIVE: Başkanlık devri
  ACTIVE --> CLOSED: SKS pasife alır
  CLOSED --> ACTIVE: SKS yeniden açar
  REJECTED --> [*]
```

### 4.5 Durum geçiş diyagramı: etkinlik onayı [YENİ]

```mermaid
stateDiagram-v2
  [*] --> PENDING_ADVISOR: Etkinlik talebi
  PENDING_ADVISOR --> PENDING_SKS: Danışman onaylar
  PENDING_ADVISOR --> DRAFT: Revizyon istenir
  PENDING_ADVISOR --> REJECTED: Reddedilir
  PENDING_SKS --> APPROVED: SKS onaylar, salon kilitlenir
  PENDING_SKS --> DRAFT: Revizyon istenir
  PENDING_SKS --> REJECTED: Reddedilir
  DRAFT --> PENDING_ADVISOR: Yeniden gönderilir
  PENDING_ADVISOR --> CANCELLED: Kulüp geri çeker
  PENDING_SKS --> CANCELLED: Kulüp geri çeker
  DRAFT --> CANCELLED: Kulüp geri çeker
  APPROVED --> CANCELLED: SKS nedenini yazarak iptal eder
  REJECTED --> [*]
  CANCELLED --> [*]
```

---

## 5. DEĞİŞİKLİK YÖNETİMİ SÜRECİ

Proje takviminin darlığı ve yönerge gereksinimlerinin hassasiyeti sebebiyle, yazılım gereksinimlerinde meydana gelecek herhangi bir kapsam değişikliği (Scope Change) aşağıdaki resmi prosedüre tabi olacaktır:

1. **Değişiklik Talep Formu:** Değişiklik ihtiyacı doğduğunda ekip üyeleri tarafından değişikliğin teknik gerekçesini, tahmini iş gücü yükünü ve teslim takvimine etkisini belirten kısa bir analiz oluşturulur.
2. **Kapsam ve Risk Değerlendirmesi:** İlgili değişikliğin 6. hafta canlı dağıtımına ve veritabanı bütünlüğüne etkisi değerlendirilir; temel mimariyi (Auth, RSVP, RBAC) bozan değişiklikler doğrudan reddedilir.
3. **Versiyon Kontrolü ve Doküman Güncelleme:** Kabul edilen gereksinim değişiklikleri bu dokümanda revizyon numarası artırılarak (v1.1.0 vb.) kayıt altına alınır; GitHub Issue ve Project panolarındaki ilgili görev kartları güncellenir.

### 5.1 Revizyon geçmişi [YENİ]

| Sürüm | Tarih | Değişiklik |
| --- | --- | --- |
| 1.0 | - | İlk sürüm (`SRS_RAPORU.pdf`): FG-01 - FG-16, TR-01 - TR-05 |
| 1.1.0 | 27.12.2026 | FG-17 - FG-27 ve TR-06 - TR-12 eklendi. Rol matrisi, onay akışı, veri modeli, güvenlik kuralları ve diyagramlar güncellendi |
| 1.1.1 | 27.12.2026 | Süper admin rolü ve sistem yönetimi: FG-28, TR-13 ve TR-14 eklendi; rol matrisi ve güvenlik kuralları güncellendi |
| 1.1.2 | 28.12.2026 | Site görselleri, metinleri, iletişim bilgileri ve seçenek listeleri süper admine açıldı, sistem yönetimi kendi sayfasına taşındı: FG-28 genişletildi, 3.3.10 ve TR-15 eklendi |
| 1.1.3 | 28.12.2026 | Ana sayfaya kapatılabilen arka plan videosu (FG-29), giriş ve çıkışa geçiş ekranı eklendi; performans ve kullanılabilirlik koşulları güncellendi |
