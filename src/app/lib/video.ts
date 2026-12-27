// YouTube ve Instagram bağlantıları: yapıştırılan metindeki video bulunur ve tek biçime çevrilir.
// Aynı biçimi veritabanı da denetler (supabase_schema.sql, _check_videos).
import { OUTDATED } from "./constants";
import { getLang } from "./i18n";

export const SITES = ["youtube", "instagram"] as const;
export type VideoSite = (typeof SITES)[number];
/** Formdaki iki alan */
export type VideoText = Record<VideoSite, string>;

/** Etkinlik ve kulüp satırındaki alanlar; ikisi birlikte dolu olabilir, eski şemada yokturlar */
export interface VideoLinks {
  video_youtube?: string | null;
  video_instagram?: string | null;
}

export interface Video {
  site: VideoSite;
  /** Saklanan adres; video kendi sitesinde de buradan açılır */
  url: string;
  /** Portaldaki oynatıcı. Instagram'ın kısa paylaşım bağlantısı gömülemez: null. */
  embed: string | null;
  poster: string | null;
  /** Shorts ve Reels dikeydir */
  tall: boolean;
}

/** Tam adres, paylaşım metni veya gömme kodu yapıştırılabilir */
function urlsIn(text: string): URL[] {
  return [...text.matchAll(/(?:https?:\/\/)?(?:[\w-]+\.)+[a-z]{2,}\/[^\s"'<>]+/gi)].flatMap(([u]) => {
    try {
      return [new URL((/^https?:/i.test(u) ? u : `https://${u}`).replace(/&amp;/g, "&"))];
    } catch {
      return [];
    }
  });
}

function youtube(u: URL): Video | null {
  const host = u.hostname.replace(/^(www|m|music)\./, "");
  const [kind, second] = u.pathname.split("/").filter(Boolean);
  const raw =
    host === "youtu.be"
      ? kind
      : /^youtube(-nocookie)?\.com$/.test(host)
        ? kind === "watch"
          ? u.searchParams.get("v")
          : ["shorts", "live", "embed", "v"].includes(kind) && !/^(videoseries|live_stream)$/.test(second) // oynatma listesi ve kanal yayını
            ? second
            : null
        : null;
  const id = raw?.match(/^[\w-]{11}(?![\w-])/)?.[0];
  if (!id) return null;
  const tall = kind === "shorts";
  return {
    site: "youtube",
    url: `https://www.youtube.com/${tall ? "shorts/" : "watch?v="}${id}`,
    embed: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0&hl=${getLang()}`,
    poster: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    tall,
  };
}

function instagram(u: URL): Video | null {
  if (!/^((www|m)\.)?instagram\.com$|^instagr\.am$/.test(u.hostname)) return null;
  const m = u.pathname.match(/^\/(?:(share\/(?:p\/|reel\/)?)|(?:[\w.]+\/)?(p|reels?|tv)\/)([\w-]{8,64})(?![\w-])/);
  if (!m) return null; // profil, hikâye, ses sayfası
  const url = `https://www.instagram.com/${m[1] ?? m[2].replace("reels", "reel") + "/"}${m[3]}/`;
  return { site: "instagram", url, embed: m[1] ? null : `${url}embed/`, poster: null, tall: true };
}

const FINDERS = { youtube, instagram };
/** Metindeki ilk video; bu siteden video yoksa null */
export function findVideo(text: string | null | undefined, site: VideoSite): Video | null {
  for (const u of urlsIn(text ?? "")) {
    const v = FINDERS[site](u);
    if (v) return v;
  }
  return null;
}

/** Tanınmayan bağlantının uyarısı; veritabanının verdiği hatayla aynıdır */
export const WRONG_LINK: VideoText = {
  youtube: "YouTube alanına bir video veya Shorts bağlantısı yapıştırın.",
  instagram: "Instagram alanına bir gönderi veya Reels bağlantısı yapıştırın; profil ve hikâye bağlantısı olmaz.",
};

export const videoText = (row: VideoLinks): VideoText => ({ youtube: row.video_youtube ?? "", instagram: row.video_instagram ?? "" });

/** Formdaki bağlantıları denetler. Değişiklik yoksa null döner: eski şemada fotoğraf ve kulüp bilgisi yine kaydedilebilir. */
export function changedVideos(row: VideoLinks, form: VideoText): { video_youtube: string; video_instagram: string } | null {
  const [video_youtube, video_instagram] = SITES.map((site) => {
    const v = findVideo(form[site], site);
    if (!v && form[site].trim()) throw new Error(WRONG_LINK[site]);
    return v?.url ?? "";
  });
  if (video_youtube === (row.video_youtube ?? "") && video_instagram === (row.video_instagram ?? "")) return null;
  if (row.video_youtube === undefined) throw new Error(OUTDATED);
  return { video_youtube, video_instagram };
}
