// Form doğrulama şemaları (SRS 3.5.4). Aynı kurallar veritabanında da uygulanır.
import { z } from "zod";

const iso = z.string().min(1, "Tarih ve saat zorunludur.");
const text = (label: string, min = 1, max = 2000) =>
  z
    .string()
    .trim()
    .min(min, min > 1 ? `${label} en az ${min} karakter olmalıdır.` : `${label} zorunludur.`)
    .max(max, `${label} çok uzun.`);
const studentNo = z
  .string()
  .trim()
  .regex(/^[0-9]{9}$/, "Öğrenci numarası 9 haneli olmalıdır.");

export const campusEmail = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[^@\s]+@(ogrenci\.)?kocaelisaglik\.edu\.tr$/, "Yalnızca @kocaelisaglik.edu.tr veya @ogrenci.kocaelisaglik.edu.tr adresleri kabul edilir.");

export const passwordSchema = z.string().min(8, "Şifre en az 8 karakter olmalıdır.");

export const registerSchema = z
  .object({
    full_name: text("Ad soyad", 3, 120).regex(/\s/, "Ad ve soyadınızı birlikte yazın."),
    student_no: studentNo,
    faculty: text("Fakülte"),
    department: text("Bölüm"),
    class_level: text("Sınıf"),
    email: campusEmail,
    password: passwordSchema,
  })
  .refine((v) => !/^[0-9]{9}@/.test(v.email) || v.email.startsWith(v.student_no), "Öğrenci numarası e-posta adresinizle uyuşmuyor.");

export const applicationSchema = z.object({
  name: text("Kulüp adı", 3, 120),
  category: text("Kategori"),
  faculty: text("Fakülte"),
  description: text("Açıklama", 10),
  vision: text("Vizyon", 10),
  advisor_id: z.string().min(1, "Akademik danışman seçin."),
  document_url: z.string().min(1, "Tüzük belgesini (PDF) yükleyin."),
  founding_members: z.array(studentNo).min(1, "En az bir kurucu yönetim üyesinin öğrenci numarasını yazın."),
});
export type ApplicationInput = z.infer<typeof applicationSchema>;

export const eventSchema = z
  .object({
    title: text("Etkinlik başlığı", 3, 160),
    description: text("Açıklama", 10),
    category: text("Etkinlik türü"),
    mode: text("Ortam"),
    committee_id: z.number().nullable(),
    start: iso,
    end: iso,
    location: text("Konum"),
    venue_id: z.number().nullable(),
    quota: z.number().int().min(1, "Kontenjan en az 1 olmalıdır."),
    sq_out: z.number().int().min(0),
    out_point: z.string().trim(),
    out_arrival: z.string().trim(),
    out_time: z.string().nullable(),
    sq_ret: z.number().int().min(0),
    ret_departure: z.string().trim(),
    ret_point: z.string().trim(),
    ret_time: z.string().nullable(),
    poster_url: z.string().nullable(),
  })
  .refine((v) => new Date(v.end) > new Date(v.start), "Bitiş saati başlangıçtan sonra olmalıdır.")
  .refine((v) => !v.sq_out || (v.out_point && v.out_arrival && v.out_time), "Gidiş servisi için kalkış, varış ve saat girin.")
  .refine((v) => !v.sq_out || !v.out_time || new Date(v.out_time) <= new Date(v.start), "Gidiş servisi etkinlikten önce kalkmalıdır.")
  .refine((v) => !v.sq_ret || (v.ret_departure && v.ret_point && v.ret_time), "Dönüş servisi için kalkış, bırakış ve saat girin.")
  .refine((v) => !v.sq_ret || !v.ret_time || new Date(v.ret_time) >= new Date(v.end), "Dönüş servisi etkinlik bitmeden kalkamaz.");
export type EventInput = z.infer<typeof eventSchema>;

export const sksClubSchema = z.object({
  name: text("Kulüp adı", 3, 120),
  category: text("Kategori"),
  faculty: text("Fakülte"),
  description: z.string().trim(),
  founded_on: z.string(),
  advisor_id: z.string().min(1, "Akademik danışman seçin."),
  president_no: studentNo,
  president_name: z.string().trim(),
  president_department: z.string().trim(),
  status: z.enum(["ACTIVE", "CLOSED"]),
});
export type SksClubInput = z.infer<typeof sksClubSchema>;

export const reservationSchema = z
  .object({
    club_id: z.number(),
    event_id: z.number().nullable(),
    venue_id: z.number().nullable(),
    purpose: z.string().trim().max(200, "Amaç en fazla 200 karakter olabilir."),
    start: iso,
    end: iso,
    equipment: z.array(z.object({ equipment_id: z.number(), qty: z.number().int("Adet tam sayı olmalıdır.").min(1) })),
  })
  .refine((v) => new Date(v.end) > new Date(v.start), "Teslim saati alıştan sonra olmalıdır.")
  .refine((v) => new Date(v.start) > new Date(), "Geçmiş bir saat için talep oluşturulamaz.")
  .refine((v) => v.venue_id !== null || v.equipment.length > 0, "Salon veya en az bir ekipman seçin.");
export type ReservationInput = z.infer<typeof reservationSchema>;

const link = z
  .string()
  .trim()
  .refine((v) => !v || /^https:\/\/[^\s"<>]+$/.test(v), "Sosyal medya bağlantıları https:// ile başlamalıdır.");
export const clubInfoSchema = z.object({
  description: text("Açıklama", 10),
  vision: z.string().trim().max(2000, "Vizyon çok uzun."),
  logo_url: z.string().nullable(),
  contact_email: z
    .string()
    .trim()
    .toLowerCase()
    .refine((v) => !v || /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(v), "Kulüp e-postası geçersiz."),
  socials: z.object({ instagram: link, x: link, linkedin: link, youtube: link, website: link }),
  activity_areas: z.array(z.string()).max(12, "En fazla 12 faaliyet alanı yazılabilir."),
  secretary_id: z.string(),
});
export type ClubInfoInput = z.infer<typeof clubInfoSchema>;

/** Kulübün, yalnızca süper adminin değiştirebildiği alanları */
export const clubAdminSchema = clubInfoSchema.extend({
  name: text("Kulüp adı", 3, 120),
  category: text("Kategori"),
  faculty: z.string(),
  founded_on: z.string(),
});
export type ClubAdminInput = z.infer<typeof clubAdminSchema>;

const filled = (re: RegExp, message: string) =>
  z
    .string()
    .trim()
    .refine((v) => !v || re.test(v), message);
/** Sitenin iletişim bilgileri ve bağlantıları (lib/site.ts); boş alan varsayılanına döner */
export const siteInfoSchema = z
  .object({
    address: filled(/^.{5,300}$/, "Adres 5 ile 300 karakter arasında olmalıdır."),
    phone: filled(/^[0-9+() ]{7,25}$/, "Telefonda yalnızca rakam, boşluk, artı ve parantez olabilir."),
    email: filled(/^[^@\s"'<>]{1,100}@[^@\s"'<>]{1,100}\.[a-z]{2,}$/, "SKS e-postası geçersiz."),
  })
  .catchall(filled(/^https:\/\/[^\s"'<>\\]{3,490}$/, "Bağlantılar https:// ile başlamalı ve boşluk içermemelidir."));

/** Süper adminin açtığı hesap: personel olabileceği için öğrenci bilgisi istenmez */
export const accountSchema = z.object({
  full_name: text("Ad soyad", 3, 120),
  email: campusEmail,
  password: passwordSchema,
  role: z.enum(["student", "academic_advisor", "sks_admin", "super_admin"]),
});
export type AccountInput = z.infer<typeof accountSchema>;

export const personSchema = z.object({
  full_name: text("Ad soyad", 3, 120),
  student_no: z.literal("").or(studentNo),
  faculty: z.string(),
  department: z.string().trim(),
  class_level: z.string(),
});
export type PersonInput = z.infer<typeof personSchema>;

export const taskSchema = z.object({
  title: text("Görev başlığı", 3, 160),
  description: z.string().trim(),
  committee_id: z.number().nullable(),
  event_id: z.number().nullable(),
  assignee_id: z.string().nullable(),
  due_date: z.string(),
});
export type TaskInput = z.infer<typeof taskSchema>;

const count = (label: string) => z.number().int(`${label} tam sayı olmalıdır.`).min(0, `${label} sıfırdan küçük olamaz.`);
export const reportSchema = z.object({
  summary: z.string().trim().min(20, "Etkinliğin içeriğini ve sonucunu en az 20 karakterle anlatın.").max(4000, "Metin çok uzun."),
  speakers: z.string().trim(),
  partners: z.string().trim(),
  participant_count: count("Katılımcı sayısı"),
  certificate_count: count("Verilen belge sayısı"),
  cash_income: z.number("Nakit geliri sayı olarak yazın.").min(0, "Nakit gelir sıfırdan küçük olamaz."),
  in_kind_income: z.string().trim(),
});
export type ReportInput = z.infer<typeof reportSchema>;

export const meetingSchema = z.object({
  kind: z.enum(["general", "board", "audit"]),
  held_on: z.string().min(1, "Toplantı tarihi bugün veya daha önce olmalıdır."),
  attendee_count: count("Katılan sayısı").nullable(),
  decisions: z.string().trim().min(10, "Alınan kararları en az 10 karakterle yazın.").max(8000, "Metin çok uzun."),
});
export type MeetingInput = z.infer<typeof meetingSchema>;

/** Şemayı uygular; ilk hatayı Türkçe mesaj olarak fırlatır. */
export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const r = schema.safeParse(value);
  if (!r.success) throw new Error(r.error.issues[0]?.message ?? "Form geçersiz.");
  return r.data;
}
