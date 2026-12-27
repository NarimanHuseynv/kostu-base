import type { MetadataRoute } from "next";
import { clubPath, eventPath } from "./lib/constants";
import { SITE_URL, getPublicData } from "./lib/public-data";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const data = await getPublicData().catch(() => null);
  const pages = ["", "/clubs", "/events", "/announcements", "/statistics", "/guide", "/verify"];
  return [
    ...pages.map((p) => ({ url: SITE_URL + p, changeFrequency: "daily" as const, priority: p ? 0.8 : 1 })),
    ...(data?.clubs ?? []).filter((c) => c.status === "ACTIVE").map((c) => ({ url: SITE_URL + clubPath(c), changeFrequency: "weekly" as const, priority: 0.6 })),
    ...(data?.events ?? []).filter((e) => e.status === "APPROVED").map((e) => ({ url: SITE_URL + eventPath(e.id), changeFrequency: "weekly" as const, priority: 0.6 })),
  ];
}
