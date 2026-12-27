// Bekleyen bildirimleri tarayıcı aboneliklerine gönderir. Kuyruğu veritabanından yalnızca
// PUSH_DISPATCH_SECRET ile okuyabilir; çağıran kullanıcıya bildirim içeriği dönmez.
import { after } from "next/server";
import { sendNotification } from "web-push";
import { userClient } from "../../../lib/server";

// Abonelik adresini kullanıcı verir; sunucu yalnızca bilinen bildirim servislerine istek atar
const PUSH_HOST = /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)$/;
interface Job {
  title: string;
  body: string | null;
  link?: string | null;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export async function POST(request: Request) {
  const db = userClient(request);
  if (!db) return Response.json({ error: "Oturum gerekli." }, { status: 401 });
  const { NEXT_PUBLIC_VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv, VAPID_SUBJECT: subject, PUSH_DISPATCH_SECRET: secret } = process.env;
  if (!pub || !priv || !subject || !secret) return Response.json({ error: "Tarayıcı bildirimleri yapılandırılmamış." }, { status: 503 });
  const { data, error } = await db.rpc("take_push_queue", { p_secret: secret });
  if (error) return Response.json({ error: "Bildirim kuyruğu okunamadı." }, { status: 503 });

  const jobs = (data as Job[]).filter((j) => URL.canParse(j.endpoint) && PUSH_HOST.test(new URL(j.endpoint).hostname));
  after(async () => {
    await Promise.allSettled(
      jobs.map(async (j) => {
        try {
          await sendNotification({ endpoint: j.endpoint, keys: { p256dh: j.p256dh, auth: j.auth } }, JSON.stringify({ title: j.title, body: j.body ?? "", link: j.link }), {
            vapidDetails: { subject, publicKey: pub, privateKey: priv },
            TTL: 86400,
            timeout: 8000,
          });
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410)
            await db.rpc("drop_push_endpoint", { p_secret: secret, p_endpoint: j.endpoint }); // abonelik kapanmış
          else console.error("Tarayıcı bildirimi gönderilemedi:", code ?? (e as Error).message);
        }
      }),
    );
  });
  return Response.json({ queued: jobs.length });
}
