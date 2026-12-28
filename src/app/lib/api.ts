import { OUTDATED, isSksRole } from "./constants";
import type { ImageKey } from "./site";
import { supabase } from "./supabase";
import type { AppData, Certificate, CertificateRow, Decision, DocBucket, EventRosterRow, Profile, PublicProfile, RosterRow, TaskStatus, UserRow } from "./types";
import type { changedVideos } from "./video";
import type {
  AccountInput,
  ApplicationInput,
  ClubAdminInput,
  ClubInfoInput,
  EventInput,
  MeetingInput,
  PersonInput,
  ReportInput,
  ReservationInput,
  SksClubInput,
  TaskInput,
} from "./schemas";

export const EMPTY: AppData = {
  site: [],
  clubs: [],
  committees: [],
  members: [],
  events: [],
  reviews: [],
  stats: [],
  registrations: [],
  feedback: [],
  comments: [],
  venues: [],
  equipment: [],
  board: [],
  reservations: [],
  reservationEquipment: [],
  resReviews: [],
  reports: [],
  meetings: [],
  announcements: [],
  audit: [],
  notifications: [],
  tasks: [],
  messages: [],
  invites: [],
  advisorNotes: [],
  profiles: {},
};

// --- oturum & profil ---
export async function getMyProfile(): Promise<Profile | null> {
  const { data: session } = await supabase.auth.getSession();
  if (!session.session) return null; // misafirde gereksiz ağ isteği yapma
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data } = await supabase.from("profiles").select("*").eq("id", auth.user.id).maybeSingle();
  return (
    (data as Profile | null) ?? {
      id: auth.user.id,
      email: auth.user.email ?? "",
      full_name: auth.user.email?.split("@")[0] ?? "Öğrenci",
      student_no: null,
      faculty: null,
      department: null,
      class_level: null,
      global_role: "student",
      avatar_color: "emerald",
    }
  );
}

// --- toplu veri çekimi ---
const PAGE = 1000; // PostgREST tek yanıtta en fazla bu kadar satır verir

/** cap verilmezse bütün satırlar sayfa sayfa okunur */
async function rows<T>(table: string, order: string, ascending: boolean, cap?: number): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const size = Math.min(PAGE, (cap ?? Infinity) - out.length);
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .order(order, { ascending })
      .range(out.length, out.length + size - 1);
    if (error) throw new Error(`${table}: ${error.message}`, { cause: error.code });
    out.push(...((data ?? []) as T[]));
    if ((data?.length ?? 0) < size || out.length === cap) return out;
  }
}

export type DataKey = keyof AppData;
type Scope = "public" | "auth" | "sks";
const SOURCES: Record<DataKey, [table: string, order: string, ascending: boolean, scope: Scope, cap?: number]> = {
  site: ["site_settings", "key", true, "public"],
  clubs: ["clubs", "name", true, "public"],
  committees: ["committees", "id", true, "public"],
  members: ["club_members", "id", true, "public"],
  events: ["events", "start_time", true, "public"],
  reviews: ["event_reviews", "id", false, "auth"],
  stats: ["event_stats", "event_id", true, "public"],
  feedback: ["event_feedback", "id", false, "public"],
  comments: ["club_comments", "id", false, "public"],
  venues: ["venues", "name", true, "auth"],
  equipment: ["equipment", "name", true, "auth"],
  board: ["reservation_board", "start_time", true, "auth"],
  announcements: ["announcements", "created_at", false, "public", 200],
  profiles: ["public_profiles", "id", true, "public"],
  registrations: ["event_registrations", "id", true, "auth"],
  reservations: ["reservations", "start_time", true, "auth"],
  reservationEquipment: ["reservation_equipment", "id", true, "auth"],
  resReviews: ["reservation_reviews", "id", false, "auth"],
  reports: ["event_reports", "event_id", false, "auth"],
  meetings: ["club_meetings", "id", false, "auth"],
  notifications: ["notifications", "id", false, "auth", 50],
  tasks: ["tasks", "id", true, "auth"],
  messages: ["sks_messages", "id", false, "auth", 200],
  invites: ["club_invites", "id", true, "auth"],
  advisorNotes: ["advisor_notes", "id", false, "auth", 200],
  audit: ["audit_log", "id", false, "sks", 1000],
};
/** Misafirin de okuduğu vitrin tabloları */
export const PUBLIC_KEYS = (Object.keys(SOURCES) as DataKey[]).filter((k) => SOURCES[k][3] === "public");
/** Sonradan gelen tablolar: şema dosyası henüz yeniden çalıştırılmadıysa portal bunlarsız da açılır */
const OPTIONAL: DataKey[] = ["site", "invites", "advisorNotes", "reviews", "resReviews", "reports", "meetings"];

/** Misafir yalnızca vitrin tablolarını, oturum açan kullanıcı RLS'nin izin verdiği her şeyi okur. */
export async function fetchBundle(profile: Profile | null, keys = Object.keys(SOURCES) as DataKey[]): Promise<Partial<AppData>> {
  const entries = await Promise.all(
    keys.map(async (k) => {
      const [table, order, asc, scope, cap] = SOURCES[k];
      if ((scope !== "public" && !profile) || (scope === "sks" && !isSksRole(profile?.global_role))) return [k, []];
      try {
        const list = await rows<unknown>(table, order, asc, cap);
        return [k, k === "profiles" ? Object.fromEntries((list as PublicProfile[]).map((p) => [p.id, p])) : list];
      } catch (e) {
        if (OPTIONAL.includes(k) && ["42P01", "PGRST205"].includes(String((e as Error).cause))) return [k, []];
        throw e;
      }
    }),
  );
  return Object.fromEntries(entries) as Partial<AppData>;
}

/**
 * FG-02: girişten sonra kullanıcının rolüne uygun panel. Genel rol doğrulanmış JWT yükünden, kulüp görevi üyelik tablosundan okunur.
 * Yalnızca yönlendirir; yetkiyi RLS ve RPC'ler güncel tablodan denetler.
 */
export async function landingPath(): Promise<string | null> {
  const { data } = await supabase.auth.getClaims();
  if (!data) return null;
  const { sub, app_metadata } = data.claims;
  const role = app_metadata?.global_role ?? (await getMyProfile())?.global_role; // veritabanı eski sürümdeyse rol JWT'de bulunmaz
  if (role === "super_admin") return "/system";
  if (role === "sks_admin") return "/admin";
  if (role === "academic_advisor") return "/advisor";
  const { data: staff } = await supabase.from("club_members").select("id").eq("user_id", sub).eq("status", "ACTIVE").neq("role", "member").limit(1);
  return staff?.length ? "/panel" : null;
}

// --- dosya yükleme (SRS 2.4 sınırları; sepet kısıtı sunucuda da uygulanır) ---
const OFFICE = "application/vnd.openxmlformats-officedocument.";
/** Tür uzantıdan belirlenir: tarayıcılar RAR ve CSV için farklı, bazen boş tür bildirir */
const TYPES = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
  doc: "application/msword",
  xls: "application/vnd.ms-excel",
  ppt: "application/vnd.ms-powerpoint",
  docx: `${OFFICE}wordprocessingml.document`,
  xlsx: `${OFFICE}spreadsheetml.sheet`,
  pptx: `${OFFICE}presentationml.presentation`,
  zip: "application/zip",
  rar: "application/vnd.rar",
  txt: "text/plain",
  csv: "text/csv",
};
type Ext = keyof typeof TYPES;
const IMAGES: Ext[] = ["jpg", "jpeg", "png", "webp"];
export const UPLOADS = {
  "club-media": { ext: IMAGES, mb: 5, label: "JPEG, PNG veya WEBP" },
  "club-documents": { ext: ["pdf"] as Ext[], mb: 15, label: "PDF" },
  "task-files": { ext: Object.keys(TYPES) as Ext[], mb: 10, label: "PDF, Word, Excel, PowerPoint, metin, CSV, görsel, ZIP veya RAR" },
};
export type Bucket = keyof typeof UPLOADS;
/** Dosya seçicinin accept değeri: telefonlar türe, masaüstü uzantıya bakar */
export const acceptOf = (bucket: Bucket) => UPLOADS[bucket].ext.flatMap((x) => [TYPES[x], "." + x]).join(",");

/** Görselde herkese açık URL, belgede yalnızca yetkililerin açabildiği depolama yolu döner. */
export async function uploadFile(file: File, bucket: Bucket): Promise<string> {
  const lim = UPLOADS[bucket];
  const ext = file.name.split(".").pop()!.toLowerCase() as Ext;
  if (!lim.ext.includes(ext)) throw new Error(`Yalnızca ${lim.label} dosyası yüklenebilir.`);
  if (file.size > lim.mb * 1024 * 1024) throw new Error(`Dosya en fazla ${lim.mb} MB olabilir.`);
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Oturum gerekli.");
  const path = `${data.session.user.id}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: TYPES[ext] });
  if (error) throw new Error(/bucket not found/i.test(error.message) ? OUTDATED : "Yükleme başarısız: " + error.message);
  return bucket === "club-media" ? supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl : path;
}

/** Yüklenen dosyanın özgün adı: depolama yolundaki klasör ve rastgele ön ek atılır */
export const fileNameOf = (path: string) =>
  path
    .split("/")
    .pop()!
    .replace(/^[0-9a-f-]{36}-/, "");

/** download: bağlantı dosyayı açmak yerine bu adla indirir */
export async function signedUrl(path: string, bucket: DocBucket, download?: string): Promise<string> {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 120, download ? { download } : undefined);
  if (error || !data) throw new Error("Belge açılamadı: " + (error?.message ?? "bulunamadı"));
  return data.signedUrl;
}

export async function openDocument(path: string, bucket: DocBucket = "club-documents") {
  const w = window.open("", "_blank"); // açılır pencere engeline takılmamak için önce aç
  try {
    const url = await signedUrl(path, bucket);
    if (w) w.location.href = url;
  } catch (e) {
    w?.close();
    throw e;
  }
}

export async function downloadDocument(path: string, bucket: DocBucket = "club-documents") {
  const a = document.createElement("a");
  a.href = await signedUrl(path, bucket, fileNameOf(path));
  a.click();
}

/** Kendi API uçlarımıza oturum belirteciyle istek */
export async function authFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const { data } = await supabase.auth.getSession();
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` },
  });
  if (!res.ok) throw new Error(((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? "İşlem başarısız.");
  return res;
}

// --- RPC sarmalayıcıları ---
/** Bildirim üretmeyen çağrılar: ardından tarayıcı bildirimi kuyruğuna bakılmaz */
const SILENT = new Set([
  "club_roster",
  "event_roster",
  "equipment_availability",
  "mark_notifications_read",
  "mark_notification_read",
  "mark_sks_message_read",
  "delete_push_subscription",
  "sks_users",
  "verify_certificate",
  "tick",
  "super_certificates",
]);

async function rpc<T = unknown>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.code === "PGRST202" ? OUTDATED : error.message);
  if (!SILENT.has(fn)) wakePush();
  return data as T;
}
/** Kuyruktaki tarayıcı bildirimlerini gönderir */
function wakePush() {
  if (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) void authFetch("/api/push/dispatch", { method: "POST" }).catch(() => undefined);
}

/** Kayıttan çıkan yüklenmiş dosyaları depodan da kaldırır; dosya silinemezse kayıt yine değişmiştir */
async function removeFiles(files: { bucket: string; path: string }[]) {
  const buckets = [...new Set(files.map((f) => f.bucket))];
  await Promise.allSettled(buckets.map((b) => supabase.storage.from(b).remove(files.filter((f) => f.bucket === b).map((f) => f.path))));
}

export const api = {
  saveProfile: (p: { full_name: string; student_no: string; faculty: string; department: string; class_level: string }) =>
    rpc("create_my_profile", { p_full_name: p.full_name, p_student_no: p.student_no, p_faculty: p.faculty, p_department: p.department, p_class_level: p.class_level }),
  markNotificationsRead: () => rpc("mark_notifications_read"),
  markNotificationRead: (id: number) => rpc("mark_notification_read", { p_id: id }),
  closeAccount: (confirm: string) => rpc("close_my_account", { p_confirm: confirm }),
  savePush: (s: { endpoint: string; p256dh: string; auth: string }) => rpc("save_push_subscription", { p_endpoint: s.endpoint, p_p256dh: s.p256dh, p_auth: s.auth }),
  deletePush: (endpoint: string) => rpc("delete_push_subscription", { p_endpoint: endpoint }),
  testPush: () => rpc("send_test_notification"),
  /** Zamanı gelen hatırlatmaları üretir; yeni bildirim çıktıysa tarayıcı bildirimleri de gönderilir */
  tick: async () => {
    if ((await rpc<number>("tick")) > 0) wakePush();
  },

  saveApplication: (id: number | null, p: ApplicationInput) => rpc<number>("save_club_application", { p_id: id, p }),
  advisorReviewClub: (id: number, d: Decision, note: string) => rpc("advisor_review_club", { p_club_id: id, p_decision: d, p_note: note }),
  sksReviewClub: (id: number, d: Decision, note: string) => rpc("sks_review_club", { p_club_id: id, p_decision: d, p_note: note }),
  sksCreateClub: (p: SksClubInput) => rpc<number>("sks_create_club", { p }),
  sksSetClubStatus: (id: number, active: boolean, note: string) => rpc("sks_set_club_status", { p_club_id: id, p_active: active, p_note: note }),
  sksSetOfficers: (id: number, advisorId: string | null, presidentId: string | null) => rpc("sks_set_officers", { p_club_id: id, p_advisor: advisorId, p_president: presidentId }),
  sksSetRole: (identifier: string, role: string) => rpc("sks_set_role", { p_identifier: identifier, p_role: role }),
  sksUsers: (query: string, filter: string, limit: number) => rpc<{ total: number; rows: UserRow[] }>("sks_users", { p_query: query, p_filter: filter, p_limit: limit }),
  sksSetAccount: (id: string, open: boolean, reason: string) => rpc("sks_set_account", { p_user: id, p_open: open, p_reason: reason }),
  updateClub: (id: number, p: ClubInfoInput, video: ReturnType<typeof changedVideos>) => rpc("update_club", { p_club_id: id, p: { ...p, ...video } }),

  saveEvent: (id: number | null, clubId: number, p: EventInput) => rpc<number>("save_event", { p_id: id, p_club_id: clubId, p }),
  advisorReviewEvent: (id: number, d: Decision, note: string) => rpc("advisor_review_event", { p_event_id: id, p_decision: d, p_note: note }),
  sksReviewEvent: (id: number, d: Decision, note: string) => rpc("sks_review_event", { p_event_id: id, p_decision: d, p_note: note }),
  cancelEventRequest: (id: number) => rpc("cancel_event_request", { p_event_id: id }),
  cancelApprovedEvent: (id: number, reason: string) => rpc("cancel_approved_event", { p_event_id: id, p_reason: reason }),
  saveReport: (eventId: number, p: ReportInput) => rpc("save_event_report", { p_event_id: eventId, p }),
  reviewReport: (eventId: number, d: Decision, note: string) => rpc("review_event_report", { p_event_id: eventId, p_decision: d, p_note: note }),
  verifyCertificate: (code: string) => rpc<(Pick<Certificate, "title" | "club" | "start_time" | "end_time"> & { holder: string })[]>("verify_certificate", { p_code: code }),
  setEventGallery: (id: number, urls: string[], video: ReturnType<typeof changedVideos>) =>
    rpc("set_event_gallery", { p_event_id: id, p_urls: urls, ...(video && { p_youtube: video.video_youtube, p_instagram: video.video_instagram }) }),
  hideFeedback: (id: number) => rpc("hide_feedback", { p_id: id }),
  eventRoster: (id: number) => rpc<EventRosterRow[]>("event_roster", { p_event_id: id }),

  rsvp: (id: number, out: boolean, ret: boolean) => rpc<string>("rsvp_event", { p_event_id: id, p_out: out, p_ret: ret }),
  cancelRsvp: (id: number) => rpc("cancel_rsvp", { p_event_id: id }),
  startAttendance: async (id: number) =>
    (await authFetch("/api/attendance/start", { method: "POST", body: JSON.stringify({ event_id: id }) })).json() as Promise<{ token: string; ttl: number }>,
  verifyAttendance: async (token: string) =>
    (await authFetch("/api/attendance/verify", { method: "POST", body: JSON.stringify({ token }) })).json() as Promise<{ event_id: number; title: string }>,
  submitFeedback: (id: number, rating: number, comment: string) => rpc("submit_feedback", { p_event_id: id, p_rating: rating, p_comment: comment }),

  postComment: (clubId: number, content: string) => rpc("post_club_comment", { p_club_id: clubId, p_content: content }),
  hideComment: (id: number) => rpc("hide_club_comment", { p_comment_id: id }),
  postAnnouncement: (title: string, body: string, clubId: number | null, pinned: boolean, expires: string, image: string | null) =>
    rpc<number>("post_announcement", {
      p_title: title,
      p_body: body,
      p_club_id: clubId,
      p_pinned: pinned,
      ...(expires && { p_expires: expires }),
      ...(image && { p_image: image }),
    }),

  applyMembership: (clubId: number) => rpc("apply_membership", { p_club_id: clubId }),
  reviewMembership: (memberId: number, approve: boolean) => rpc("review_membership", { p_member_id: memberId, p_approve: approve }),
  leaveClub: (clubId: number) => rpc("leave_club", { p_club_id: clubId }),
  roster: (clubId: number) => rpc<RosterRow[]>("club_roster", { p_club_id: clubId }),
  setMember: (clubId: number, identifier: string, role: string, committeeId: number | null, name = "", department = "") =>
    rpc("add_club_member", {
      p_club_id: clubId,
      p_identifier: identifier,
      p_role: role,
      p_committee_id: committeeId,
      ...(name && { p_name: name }),
      ...(department && { p_department: department }),
    }),
  cancelInvite: (id: number) => rpc("cancel_invite", { p_id: id }),
  removeMember: (id: number, reason: string, detail: string) => rpc("remove_member", { p_member_id: id, p_reason: reason, p_detail: detail }),
  transferPresidency: (clubId: number, userId: string) => rpc("transfer_presidency", { p_club_id: clubId, p_new_user: userId }),
  saveCommittee: (id: number | null, clubId: number, name: string, description: string) =>
    rpc("save_committee", { p_id: id, p_club_id: clubId, p_name: name, p_description: description }),
  deleteCommittee: (id: number) => rpc("delete_committee", { p_id: id }),
  saveMeeting: (id: number | null, clubId: number, p: MeetingInput) => rpc("save_meeting", { p_id: id, p_club_id: clubId, p }),
  deleteMeeting: (id: number) => rpc("delete_meeting", { p_id: id }),

  saveTask: (id: number | null, clubId: number, p: TaskInput) => rpc<number>("save_task", { p_id: id, p_club_id: clubId, p }),
  deleteTask: (id: number) => rpc("delete_task", { p_id: id }),
  setTaskStatus: (id: number, status: TaskStatus) => rpc("set_task_status", { p_id: id, p_status: status }),
  submitTask: (id: number, note: string, path: string | null) => rpc("submit_task", { p_id: id, p_note: note, p_path: path }),

  sendSksMessage: (clubId: number, subject: string, body: string) => rpc("send_sks_message", { p_club_id: clubId, p_subject: subject, p_body: body }),
  markSksMessageRead: (id: number) => rpc("mark_sks_message_read", { p_id: id }),
  replySksMessage: (id: number, reply: string) => rpc("reply_sks_message", { p_id: id, p_reply: reply }),
  advisorNotify: (clubId: number, scope: string, title: string, body: string) => rpc("advisor_notify", { p_club_id: clubId, p_scope: scope, p_title: title, p_body: body }),

  saveVenue: (id: number | null, name: string, kind: string, capacity: number) => rpc("save_venue", { p_id: id, p_name: name, p_kind: kind, p_capacity: capacity }),
  saveEquipment: (id: number | null, name: string, total: number) => rpc("save_equipment", { p_id: id, p_name: name, p_total: total }),
  equipmentFree: (start: string, end: string) => rpc<{ equipment_id: number; free: number }[]>("equipment_availability", { p_start: start, p_end: end }),
  requestReservation: (p: ReservationInput) =>
    rpc<number>("request_reservation", {
      p_club_id: p.club_id,
      p_event_id: p.event_id,
      p_venue_id: p.venue_id,
      p_start: p.start,
      p_end: p.end,
      p_equipment: p.equipment,
      ...(p.purpose && { p_purpose: p.purpose }),
    }),
  sksReviewReservation: (id: number, d: Decision, note: string) => rpc("sks_review_reservation", { p_res_id: id, p_decision: d, p_note: note }),
  setCustody: (id: number, status: string) => rpc("set_equipment_custody", { p_res_eq_id: id, p_status: status }),

  // Süper admin (FG-28). Hesap açma ve şifre atama servis anahtarı ister; bu yüzden sunucudaki uçtan geçer.
  superCreateUser: (p: AccountInput) => authFetch("/api/admin/users", { method: "POST", body: JSON.stringify(p) }),
  superSetPassword: (id: string, password: string) => authFetch("/api/admin/users", { method: "PATCH", body: JSON.stringify({ id, password }) }),
  superSaveUser: (id: string, p: PersonInput) => rpc("super_save_user", { p_user: id, p }),
  superDeleteUser: (id: string) => rpc("super_delete_user", { p_user: id }),
  superSaveClub: (id: number, p: ClubAdminInput, video: ReturnType<typeof changedVideos>) => rpc("super_save_club", { p_club_id: id, p: { ...p, ...video } }),
  superSaveEvent: (id: number, p: EventInput) => rpc("super_save_event", { p_id: id, p }),
  superSaveAnnouncement: (id: number, title: string, body: string, pinned: boolean, expires: string, image: string | null) =>
    rpc("super_save_announcement", { p_id: id, p_title: title, p_body: body, p_pinned: pinned, p_expires: expires || null, p_image: image }),
  superSetVideo: (type: "club" | "event", id: number, youtube: string, instagram: string) =>
    rpc("super_set_video", { p_type: type, p_id: id, p_youtube: youtube, p_instagram: instagram }),
  superDelete: async (type: "club" | "event" | "venue" | "equipment" | "announcement" | "reservation", id: number) =>
    removeFiles(await rpc("super_delete", { p_type: type, p_id: id })),
  /** Site ayarları (lib/site.ts): null değer varsayılana döndürür */
  superSaveSite: async (p: Record<string, unknown>) => removeFiles(await rpc("super_save_site", { p })),
  /** Görseli yükler ve ayara yazar; ayar yazılamazsa yüklenen dosya depoda kalmaz */
  superSetImage: async (key: ImageKey, file: File) => {
    const src = await uploadFile(file, "club-media");
    try {
      await api.superSaveSite({ [key]: src });
    } catch (e) {
      await removeFiles([{ bucket: "club-media", path: src.split("/club-media/")[1] }]);
      throw e;
    }
  },
  superCertificates: (eventId: number) => rpc<CertificateRow[]>("super_certificates", { p_event_id: eventId }),
  superSetAttendance: (regId: number, attended: boolean) => rpc("super_set_attendance", { p_reg: regId, p_attended: attended }),
};
