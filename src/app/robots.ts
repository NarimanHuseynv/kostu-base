import type { MetadataRoute } from "next";
import { SITE_URL } from "./lib/public-data";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/system", "/advisor", "/panel", "/reservations", "/me"] }, sitemap: `${SITE_URL}/sitemap.xml` };
}
