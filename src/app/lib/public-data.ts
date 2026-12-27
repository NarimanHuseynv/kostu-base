// Vitrin verisi sunucuda okunur (SRS 3.7): arama motoru ve ilk açılış dolu HTML alır.
// Oturumsuz istemci kullanılır; RLS yalnızca herkese açık satırları verir.
import { cacheLife } from "next/cache";
import { fetchBundle } from "./api";

export async function getPublicData() {
  "use cache";
  cacheLife("minutes");
  return fetchBundle(null);
}

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
