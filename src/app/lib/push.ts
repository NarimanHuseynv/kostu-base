// Tarayıcı bildirimi aboneliği (site kapalıyken de çalışır)
import { api } from "./api";

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

export const pushSupported = () => !!KEY && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const current = async () => (await navigator.serviceWorker.getRegistration("/sw.js"))?.pushManager.getSubscription() ?? null;
export const pushEnabled = async () => pushSupported() && Notification.permission === "granted" && !!(await current());

export async function enablePush() {
  if (!KEY || !pushSupported()) throw new Error("Bu tarayıcı bildirimleri desteklemiyor.");
  if ((await Notification.requestPermission()) !== "granted") throw new Error("Bildirim izni verilmedi. Tarayıcının site ayarlarından izin verebilirsiniz.");
  await navigator.serviceWorker.register("/sw.js");
  const reg = await navigator.serviceWorker.ready;
  const raw = atob(KEY.replace(/-/g, "+").replace(/_/g, "/"));
  const sub =
    (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, (c) => c.charCodeAt(0)) }));
  const { p256dh, auth } = sub.toJSON().keys ?? {};
  if (!p256dh || !auth) throw new Error("Abonelik oluşturulamadı.");
  await api.savePush({ endpoint: sub.endpoint, p256dh, auth });
}

/** Çıkışta da çağrılır: ortak bilgisayarda sonraki kişi öncekinin bildirimini görmesin */
export async function disablePush() {
  if (!pushSupported()) return;
  const sub = await current();
  if (!sub) return;
  await api.deletePush(sub.endpoint).catch(() => undefined);
  await sub.unsubscribe();
}
