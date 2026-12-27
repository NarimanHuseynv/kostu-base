// KOSTÜ Base — veritabanı ile birebir eşleşen tip tanımları
import type { VideoLinks } from "./video";

export type GlobalRole = "student" | "academic_advisor" | "sks_admin" | "super_admin";
export type ClubRole = "president" | "vice_president" | "committee_head" | "committee_member" | "member";
export type ClubStatus = "PENDING_ADVISOR" | "PENDING_SKS" | "ACTIVE" | "REVISION" | "REJECTED" | "CLOSED";
export type EventStatus = "DRAFT" | "PENDING_ADVISOR" | "PENDING_SKS" | "APPROVED" | "REJECTED" | "CANCELLED";
export type RegStatus = "CONFIRMED" | "WAITLIST" | "CANCELLED";
export type ReservationStatus = "PENDING_SKS" | "APPROVED" | "REJECTED";
export type CustodyStatus = "REQUESTED" | "DELIVERED" | "RETURNED";
export type TaskStatus = "TODO" | "IN_PROGRESS" | "SUBMITTED" | "DONE";
export type MessageStatus = "OPEN" | "ANSWERED" | "CLOSED";
export type ReportStatus = "SUBMITTED" | "REVISION" | "APPROVED";
export type MeetingKind = "general" | "board" | "audit";
export type Decision = "approve" | "reject" | "revise";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  student_no: string | null;
  faculty: string | null;
  department: string | null;
  class_level: string | null;
  global_role: GlobalRole;
  avatar_color: string;
}

export type PublicProfile = Pick<Profile, "id" | "full_name" | "avatar_color" | "global_role">;

/** SKS'nin kullanıcı listesindeki satır */
export interface UserRow extends Profile {
  created_at: string;
  closed_at: string | null;
  closed_reason: string | null;
  clubs: { id: number; name: string; role: ClubRole | "advisor" }[];
}

export interface Club extends VideoLinks {
  id: number;
  name: string;
  slug: string | null;
  category: string;
  faculty: string | null;
  description: string | null;
  vision: string | null;
  logo_emoji: string;
  logo_url: string | null;
  founder_id: string | null;
  president_id: string | null;
  advisor_id: string | null;
  advisor_name: string | null;
  document_url: string | null;
  founding_members: string[];
  founded_on: string | null;
  status: ClubStatus;
  review_note: string | null;
  created_at: string;
  /** Kulübün ortak adresi; kişisel e-posta hiçbir zaman burada yer almaz */
  contact_email?: string | null;
  socials?: Partial<Record<SocialKey, string>>;
  activity_areas?: string[];
  secretary_id?: string | null;
  updated_at?: string;
}
export type SocialKey = "instagram" | "x" | "linkedin" | "youtube" | "website";

export interface Committee {
  id: number;
  club_id: number;
  name: string;
  description: string | null;
  head_id: string | null;
}

export interface ClubMember {
  id: number;
  club_id: number;
  user_id: string;
  committee_id: number | null;
  role: ClubRole;
  status: "PENDING" | "ACTIVE" | "REMOVED";
  joined_at: string;
}

export interface EventItem extends VideoLinks {
  id: number;
  club_id: number;
  committee_id: number | null;
  title: string;
  description: string | null;
  category: string;
  mode: string;
  start_time: string;
  end_time: string;
  location: string | null;
  quota: number;
  outbound_point: string | null;
  outbound_arrival: string | null;
  outbound_time: string | null;
  return_departure: string | null;
  return_point: string | null;
  return_time: string | null;
  service_quota_out: number;
  service_quota_return: number;
  poster_url: string | null;
  status: EventStatus;
  /** Yalnızca eski şemada dolu; yeni notlar event_reviews tablosundadır */
  review_note?: string | null;
  approved_at?: string | null;
  gallery?: string[];
  venue_id?: number | null;
  created_at?: string;
}

/** Danışman veya SKS kararı. Yalnızca SKS, danışman ve kulüp yönetimi okuyabilir. */
export interface EventReview {
  id: number;
  event_id: number;
  stage: "advisor" | "sks";
  decision: Decision;
  note: string | null;
  reviewer_id: string | null;
  created_at: string;
}

export interface Registration {
  id: number;
  event_id: number;
  user_id: string;
  outbound_service: boolean;
  return_service: boolean;
  status: RegStatus;
  attended: boolean;
}

export interface EventStat {
  event_id: number;
  confirmed_count: number;
  waitlist_count: number;
  out_service_count: number;
  return_service_count: number;
  attended_count: number;
}

export interface Feedback {
  id: number;
  event_id: number;
  user_id: string;
  rating: number;
  comment: string | null;
  hidden?: boolean;
}

export interface ClubComment {
  id: number;
  club_id: number;
  user_id: string;
  content: string;
  hidden: boolean;
  created_at: string;
}

export interface Venue {
  id: number;
  name: string;
  kind: string;
  capacity: number;
}

export interface Equipment {
  id: number;
  name: string;
  total_qty: number;
  available_qty: number;
}

export interface Reservation {
  id: number;
  club_id: number;
  event_id: number | null;
  /** null: yalnızca ekipman talebi */
  venue_id: number | null;
  purpose?: string | null;
  start_time: string;
  end_time: string;
  status: ReservationStatus;
  note: string | null;
}

/** Salon veya ekipman kararının gerekçesi. Yalnızca SKS, danışman, kulüp başkanı ve yardımcısı okuyabilir. */
export interface ReservationReview {
  id: number;
  reservation_id: number;
  decision: Decision;
  note: string | null;
  reviewer_id: string | null;
  created_at: string;
}

/** Etkinlik sonuç bildirimi (Öğrenci Kulüpleri Yönergesi, EK-6) */
export interface EventReport {
  event_id: number;
  summary: string;
  speakers: string | null;
  partners: string | null;
  participant_count: number;
  certificate_count: number;
  cash_income: number;
  in_kind_income: string | null;
  status: ReportStatus;
  review_note: string | null;
  submitted_by: string | null;
  submitted_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
}

/** Karar defterindeki toplantı */
export interface ClubMeeting {
  id: number;
  club_id: number;
  kind: MeetingKind;
  held_on: string;
  attendee_count: number | null;
  decisions: string;
  created_by: string | null;
  created_at: string;
}

/** Katılım belgesinin alanları; kod sunucuda imzalanır */
export interface Certificate {
  code: string;
  full_name: string;
  title: string;
  club: string;
  start_time: string;
  end_time: string;
  location: string | null;
  mode: string;
}

/** Süper adminin belge listesi: etkinliğin kesin kayıtlı katılımcısı. Belgesi yoksa code boştur. */
export interface CertificateRow {
  reg_id: number;
  full_name: string;
  student_no: string | null;
  attended: boolean;
  code: string | null;
}

/** Herkese açık doluluk panosu (kişisel veri içermez) */
export interface BoardRow {
  id: number;
  venue_id: number;
  club_name: string;
  start_time: string;
  end_time: string;
  status: ReservationStatus;
  club_id?: number;
  title?: string | null;
}

export interface ReservationEquipment {
  id: number;
  reservation_id: number;
  equipment_id: number;
  qty: number;
  custody_status: CustodyStatus;
  delivered_at: string | null;
  returned_at: string | null;
}

export interface Announcement {
  id: number;
  club_id: number | null;
  title: string;
  body: string | null;
  pinned: boolean;
  created_at: string;
  expires_at?: string | null;
  /** Eski şemada alan yoktur */
  image_url?: string | null;
}

/** Süper adminin değiştirdiği site ayarı; değiştirilmeyen ayarın satırı olmaz (lib/site.ts) */
export interface SiteRow {
  key: string;
  value: unknown;
}

export interface AuditEntry {
  id: number;
  actor_name: string | null;
  action: string;
  detail: string | null;
  created_at: string;
}

export interface Notification {
  id: number;
  sender: string;
  title: string;
  body: string | null;
  read_at: string | null;
  created_at: string;
  /** Bildirimin açtığı sayfa; eski şemada alan yoktur */
  link?: string | null;
}

export interface Task {
  id: number;
  club_id: number;
  committee_id: number | null;
  event_id: number | null;
  title: string;
  description: string | null;
  assignee_id: string | null;
  due_date: string | null;
  status: TaskStatus;
  submission_note: string | null;
  submission_path: string | null;
  submission_bucket?: DocBucket;
  submitted_at: string | null;
}
export type DocBucket = "club-documents" | "task-files";

export interface SksMessage {
  id: number;
  club_id: number;
  sender_id: string | null;
  subject: string;
  body: string;
  status: MessageStatus;
  reply: string | null;
  replied_at: string | null;
  /** SKS mesajı ilk açtığında dolar; eski şemada alan yoktur */
  read_at?: string | null;
  created_at: string;
}

/** Portala henüz kayıt olmamış öğrenci için bekleyen kadro ataması */
export interface ClubInvite {
  id: number;
  club_id: number;
  student_no: string;
  full_name: string | null;
  department?: string | null;
  role: ClubRole;
  committee_id: number | null;
}

export interface AdvisorNote {
  id: number;
  club_id: number;
  sender_id: string | null;
  scope: string;
  title: string;
  body: string | null;
  created_at: string;
}

export interface RosterRow {
  member_id: number;
  user_id: string;
  full_name: string;
  student_no: string | null;
  department: string | null;
  class_level: string | null;
  role: ClubRole;
  committee_id: number | null;
  status: "PENDING" | "ACTIVE";
  joined_at: string;
}

export interface EventRosterRow {
  full_name: string;
  student_no: string | null;
  department: string | null;
  status: RegStatus;
  outbound_service: boolean;
  return_service: boolean;
  attended: boolean;
  attended_at: string | null;
}

export interface AppData {
  site: SiteRow[];
  clubs: Club[];
  committees: Committee[];
  members: ClubMember[];
  events: EventItem[];
  reviews: EventReview[];
  stats: EventStat[];
  registrations: Registration[];
  feedback: Feedback[];
  comments: ClubComment[];
  venues: Venue[];
  equipment: Equipment[];
  board: BoardRow[];
  reservations: Reservation[];
  reservationEquipment: ReservationEquipment[];
  resReviews: ReservationReview[];
  reports: EventReport[];
  meetings: ClubMeeting[];
  announcements: Announcement[];
  audit: AuditEntry[];
  notifications: Notification[];
  tasks: Task[];
  messages: SksMessage[];
  invites: ClubInvite[];
  advisorNotes: AdvisorNote[];
  profiles: Record<string, PublicProfile>;
}
