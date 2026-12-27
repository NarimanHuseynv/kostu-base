// Kocaeli Sağlık ve Teknoloji Üniversitesi'nin herkese açık kurumsal bilgileri.
// Kaynak: kocaelisaglik.edu.tr (Aralık 2026). Kişi adı ve kişisel e-posta bilinçli olarak alınmamıştır (KVKK).

export const KOSTU_SITE = "https://kocaelisaglik.edu.tr";

export const UNIVERSITY = {
  address: "Yeniköy Mahallesi Ilıca Caddesi No:29, 41275 Başiskele/Kocaeli",
  phone: "0262 999 80 85",
  tel: "tel:+902629998085",
  email: "info@kocaelisaglik.edu.tr",
  map: "https://www.google.com/maps/search/?api=1&query=Kocaeli+Sa%C4%9Fl%C4%B1k+ve+Teknoloji+%C3%9Cniversitesi+Ba%C5%9Fiskele",
  social: [
    ["Instagram", "https://www.instagram.com/kocaelisaglik.t.uni/"],
    ["X", "https://x.com/KocaeliSaglK"],
    ["LinkedIn", "https://tr.linkedin.com/school/kostu/"],
    ["YouTube", "https://www.youtube.com/@kostu"],
  ],
} as const;

/** Sağlık, Kültür ve Spor Daire Başkanlığı */
export const SKS = {
  email: "sks@kocaelisaglik.edu.tr",
  page: `${KOSTU_SITE}/saglik-kultur-ve-spor-daire-baskanligi`,
  /** Öğrenci Kulüpleri Yönergesi (PDF) */
  directive: `${KOSTU_SITE}/media/uploads/saglik-kultur-spor/ogrenci_kulupleri_yonergesi_14_12.pdf`,
  /** Etkinlik talep formu (Word) */
  eventForm: `${KOSTU_SITE}/media/uploads/saglik-kultur-spor/Etkinlik-Talep-Formu.docx`,
} as const;

/** Fakülte, enstitü ve yüksekokulların programları */
export const PROGRAMS: Record<string, string[]> = {
  "Mühendislik ve Doğa Bilimleri Fakültesi": ["Bilgisayar Mühendisliği", "Yazılım Mühendisliği"],
  "Eczacılık Fakültesi": ["Eczacılık", "Eczacılık (İngilizce)"],
  "Diş Hekimliği Fakültesi": ["Diş Hekimliği", "Diş Hekimliği (İngilizce)"],
  "Sağlık Bilimleri Fakültesi": ["Hemşirelik", "Fizyoterapi ve Rehabilitasyon", "Ebelik"],
  "Sosyal ve Beşeri Bilimler Fakültesi": ["Psikoloji", "İşletme", "Uluslararası Ticaret ve Finansman"],
  "Avrupa Meslek Yüksekokulu": [
    "Bilgisayar Programcılığı",
    "Bilgisayar Teknolojisi",
    "Web Tasarımı ve Kodlama",
    "Çocuk Gelişimi",
    "Ağız ve Diş Sağlığı",
    "Hibrid ve Elektrikli Taşıtlar Teknolojisi",
    "Engelliler İçin Gölge Öğreticilik",
    "Fizyoterapi",
    "Ameliyathane Hizmetleri",
    "Anestezi",
    "Diyaliz",
    "Eczane Hizmetleri",
    "Odyometri",
    "Optisyenlik",
    "Tıbbi Dokümantasyon ve Sekreterlik",
    "Tıbbi Görüntüleme Teknikleri",
    "Tıbbi Laboratuvar Teknikleri",
    "İlk ve Acil Yardım",
    "Dijital Sağlık Sistemleri Teknikerliği",
    "Tele-Sağlık Teknikerliği",
    "Tıbbi Veri İşleme Teknikerliği",
    "Deniz Liman İşletmeciliği",
    "E-Ticaret ve Pazarlama",
  ],
  "Gebze OSB Meslek Yüksekokulu": ["Bilgisayar Programcılığı", "Diş Protez Teknolojisi", "Elektrik", "Makine", "Otomotiv Teknolojisi"],
  "Lisansüstü Eğitim Enstitüsü": ["Sağlık Bilişimi", "İş Sağlığı ve Güvenliği", "Fizyoterapi ve Rehabilitasyon", "Bilişim Sistemleri Mühendisliği"],
};

/** Portalın yönlendirdiği resmî sayfalar */
export const KOSTU_LINKS = {
  news: `${KOSTU_SITE}/haberler/`,
  announcements: `${KOSTU_SITE}/duyurular/`,
  calendar: `${KOSTU_SITE}/akademik-takvim`,
  library: `${KOSTU_SITE}/kutuphane`,
  units: `${KOSTU_SITE}/birimler`,
  mission: `${KOSTU_SITE}/misyon-vizyon`,
  digikostu: `${KOSTU_SITE}/digikostu`,
} as const;
