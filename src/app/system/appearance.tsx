"use client";

// Sitenin görselleri, videoları, metinleri, iletişim bilgileri ve listeleri. Değişiklik kaydedilince yayındadır, her zaman varsayılana dönülebilir.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUp, ImageUp, Loader2, Plus, RotateCcw, X } from "lucide-react";
import { acceptOf, api, uploadFile } from "../lib/api";
import { LANGS, tr, trx, type Key, type Lang } from "../lib/i18n";
import { parse, siteInfoSchema } from "../lib/schemas";
import { NO_FILMS, SITE, SITE_LABELS, filmsOf, isFilm, textKey, textsOf, type ImageKey, type InfoKey, type ListKey, type Photo, type SiteKey } from "../lib/site";
import { errMsg, useAct, useApp } from "../components/ctx";
import { useForm } from "../components/forms";
import { SiteImage } from "../components/site";
import { Badge, Button, Card, Empty, ErrorBox, Field, Modal } from "../components/ui";
import { Actions, Name, Records } from "./records";

/** Dosya seçtiren düğme. name: ekran okuyucunun okuduğu ad */
function UploadButton({ label, name, multiple, busy, onFiles }: { label: string; name?: string; multiple?: boolean; busy: boolean; onFiles: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        hidden
        multiple={multiple}
        accept={acceptOf("club-media")}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
      <Button type="button" size="sm" variant="secondary" disabled={busy} aria-label={name} onClick={() => input.current?.click()}>
        {busy ? <Loader2 size={14} className="animate-spin" /> : <ImageUp size={14} />} {busy ? tr("Yükleniyor…") : label}
      </Button>
    </>
  );
}

/** Ayarı siler; site koddaki varsayılana döner */
function ResetButton({ setting, name }: { setting: string; name: string }) {
  const { busy, run } = useAct();
  return (
    <Button
      size="sm"
      variant="ghost"
      disabled={busy}
      aria-label={tr("{x}: varsayılana dön", { x: name })}
      onClick={() => run(() => api.superSaveSite({ [setting]: null }), tr("Varsayılana dönüldü."))}
    >
      <RotateCcw size={14} /> {tr("Varsayılana dön")}
    </Button>
  );
}

// ===================== GÖRSELLER =====================
const IMAGES: [key: ImageKey, where: Key][] = [
  ["image_home", "Ana sayfanın en üstünde durur; site bağlantısı paylaşılınca da bu görünür. Yatay, en az 1600 piksel genişliğinde bir fotoğraf seçin."],
  ["image_event", "Ana sayfa vitrininde, afişi olmayan yaklaşan etkinliğin yanında görünür."],
  ["image_poster", "Etkinlik listelerinde afişin yerini alır."],
  ["image_login", "Giriş sayfasında yazıların arkasında, koyu tonda görünür."],
  ["image_logo", "Üst başlıkta ve giriş sayfasında görünür. Kare ve saydam bir PNG seçin. PDF belgelerinde resmî amblem kalır."],
  ["image_logo_wide", "Sayfaların altında ve giriş penceresinde görünür."],
];

export function Images() {
  const { site } = useApp();
  return (
    <div className="space-y-6">
      <p className="text-mute text-sm">
        {tr("Seçtiğiniz görsel hemen yayına girer. JPEG, PNG veya WEBP, en fazla 5 MB. Kulüp logosu, afiş ve etkinlik fotoğrafları kendi sekmelerinden değişir.")}
      </p>
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {IMAGES.map(([name, where]) => (
          <ImageCard key={name} name={name} where={trx(where)} />
        ))}
      </ul>
      <ListCard
        setting="list_videos"
        about={tr("Ana sayfanın arkasında sessizce ve sırayla döner. Video ekleyin, çıkarın veya sırasını değiştirin; hepsi çıkarılırsa sayfa videosuz görünür.")}
        action={tr("Videoları düzenle")}
        empty={tr("Video yok; ana sayfa videosuz görünüyor.")}
        form={FilmsForm}
      >
        {filmsOf(site).map((src) => (
          <li key={src}>
            <Clip src={src} />
            <span className="text-mute mt-1 block truncate text-xs">{filmName(src)}</span>
          </li>
        ))}
      </ListCard>
      <ListCard
        setting="photos"
        about={tr("Ana sayfanın altındaki bölüm. Fotoğraf ekleyin, çıkarın veya sırasını değiştirin; hepsi çıkarılırsa bölüm görünmez.")}
        action={tr("Fotoğrafları düzenle")}
        empty={tr("Fotoğraf yok; bölüm ana sayfada görünmüyor.")}
        form={PhotosForm}
      >
        {site.photos.map((p, i) => (
          <li key={`${i}${p.src}`}>
            <Thumb photo={p} />
            <span className="text-mute mt-1 block text-xs">{trx(p.alt)}</span>
          </li>
        ))}
      </ListCard>
    </div>
  );
}

function ImageCard({ name, where }: { name: ImageKey; where: string }) {
  const { site } = useApp();
  const { busy, run } = useAct();
  const label = trx(SITE_LABELS[name]);
  const logo = name.startsWith("image_logo");
  return (
    <li className="kb-card flex flex-col overflow-hidden">
      <span className={`relative block h-44 ${logo ? "bg-white" : "bg-wash"}`}>
        <SiteImage name={name} fill sizes="(max-width: 640px) 100vw, 420px" className={logo ? "object-contain p-5" : "object-cover"} />
      </span>
      <div className="flex flex-1 flex-col gap-3 border-t border-line p-4">
        <h2 className="flex flex-wrap items-center gap-2 font-bold text-ink">
          {label} {site[name] !== SITE[name] && <Badge tone="sky">{tr("Değiştirildi")}</Badge>}
        </h2>
        <p className="flex-1 text-sm text-soft">{where}</p>
        <div className="flex flex-wrap gap-2">
          <UploadButton
            label={tr("Görseli değiştir")}
            name={tr("{x}: görseli değiştir", { x: label })}
            busy={busy}
            onFiles={([file]) => run(() => api.superSetImage(name, file), tr("Görsel değiştirildi."))}
          />
          {site[name] !== SITE[name] && <ResetButton setting={name} name={label} />}
        </div>
      </div>
    </li>
  );
}

/** Ana sayfadaki video ve fotoğraf listesi: önizleme, düzenleme penceresi, varsayılana dönüş */
function ListCard({
  setting,
  about,
  action,
  empty,
  form: Form,
  children,
}: {
  setting: "list_videos" | "photos";
  about: string;
  action: string;
  empty: string;
  form: (p: { onClose: () => void }) => ReactNode;
  children: ReactNode[];
}) {
  const { site } = useApp();
  const [edit, setEdit] = useState(false);
  const label = trx(SITE_LABELS[setting]);
  const changed = site[setting] !== SITE[setting];
  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex flex-wrap items-center gap-2 font-bold text-ink">
            {label} {changed && <Badge tone="sky">{tr("Değiştirildi")}</Badge>}
          </h2>
          <p className="text-sm text-soft">{about}</p>
        </div>
        <span className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => setEdit(true)}>
            {action}
          </Button>
          {changed && <ResetButton setting={setting} name={label} />}
        </span>
      </div>
      {children.length > 0 ? <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{children}</ul> : <Empty>{empty}</Empty>}
      {edit && <Form onClose={() => setEdit(false)} />}
    </Card>
  );
}

// ---------- Arka plan videoları ----------
const MAX_FILMS = 12;

/** Videonun birinci saniyesindeki karesi; dosyanın tamamı inmez */
const Clip = ({ src }: { src: string }) => (
  <video src={`${src}#t=1`} preload="metadata" muted playsInline aria-hidden tabIndex={-1} className="aspect-[3/2] w-full rounded-lg bg-wash object-cover" />
);

/** "web_site_genel_tanıtım.mp4" */
function filmName(src: string) {
  const file = src.split("?")[0].split("/").pop()!;
  try {
    return decodeURIComponent(file);
  } catch {
    return file;
  }
}

/** Videonun en ve boyu; tarayıcı açamazsa null */
function sizeOf(src: string) {
  return new Promise<{ w: number; h: number } | null>((done) => {
    const v = document.createElement("video");
    const end = (ok: boolean) => {
      clearTimeout(timer);
      done(ok && v.videoWidth ? { w: v.videoWidth, h: v.videoHeight } : null);
      v.onloadedmetadata = v.onerror = null;
      v.removeAttribute("src");
      v.load();
    };
    const timer = setTimeout(() => end(false), 15_000);
    v.preload = "metadata";
    v.onloadedmetadata = () => end(true);
    v.onerror = () => end(false);
    v.src = src;
  });
}

/** Adresi tarayıcıda dener, listeye yazılacak adresi döndürür. Kurallar: en çok 120 karakter (veritabanı) ve 1920×1080. */
async function checkFilm(address: string): Promise<string> {
  if (!isFilm(address)) throw new Error("Videonun .mp4 veya .webm ile biten adresini yazın. YouTube ve Instagram bağlantısı burada oynamaz.");
  // Okulun sitesindeki büyük dosyaların aynı adla hafif bir kopyası vardır; varsa o kullanılır
  const light = address.replace(/(kocaelisaglik\.edu\.tr\/media\/slider\/video\/)(?!mobil\/)/i, "$1mobil/");
  for (const src of new Set([light, address])) {
    const size = await sizeOf(src);
    if (!size) continue;
    if (size.w * size.h > 1920 * 1080) throw new Error(`Bu video ${size.w}×${size.h} çözünürlükte. En fazla 1920×1080 bir video seçin.`);
    if (src.length > 120) throw new Error("Video adresi en fazla 120 karakter olabilir.");
    return src;
  }
  throw new Error("Video bu adresten açılamadı. Adresi tarayıcıda açıp deneyin.");
}

function FilmsForm({ onClose }: { onClose: () => void }) {
  const { site } = useApp();
  const { busy, err, submit } = useForm();
  const [list, setList] = useState(() => filmsOf(site));
  const [address, setAddress] = useState("");
  const [checking, setChecking] = useState(false);
  const [msg, setMsg] = useState("");
  /** Adres kutusunda yazılı videoyla birlikte liste */
  async function withNew() {
    if (!address.trim()) return list;
    if (list.length >= MAX_FILMS) throw new Error("En fazla 12 video eklenebilir.");
    const src = await checkFilm(address.trim());
    if (list.includes(src)) throw new Error("Bu video listede var.");
    return [...list, src];
  }
  async function add() {
    setChecking(true);
    setMsg("");
    try {
      setList(await withNew());
      setAddress("");
    } catch (x) {
      setMsg(errMsg(x));
    } finally {
      setChecking(false);
    }
  }
  const save = async () => {
    const next = await withNew(); // "Video ekle"ye basılmadan kaydedilen adres kaybolmaz
    await api.superSaveSite({ list_videos: next.join() === SITE.list_videos.join() ? null : next.length ? next : NO_FILMS });
  };
  return (
    <Modal open onClose={onClose} size="lg" title={trx(SITE_LABELS.list_videos)}>
      <form className="space-y-4" onSubmit={submit(save, tr("Videolar kaydedildi."), onClose)}>
        <ErrorBox>{err || msg}</ErrorBox>
        <ul className="divide-y divide-line">
          {list.map((src, i) => (
            <li key={src} className="flex items-center gap-3 py-3 first:pt-0">
              <span className="w-24 shrink-0">
                <Clip src={src} />
              </span>
              <span className="min-w-0 flex-1 break-words text-sm text-ink">{filmName(src)}</span>
              <UpButton first={i === 0} label={tr("Video {n}, öne al", { n: i + 1 })} onClick={() => setList(raise(list, i))} />
              <RemoveButton label={tr("Video {n}, çıkar", { n: i + 1 })} onClick={() => setList(list.filter((x) => x !== src))} />
            </li>
          ))}
        </ul>
        {list.length === 0 && <Empty>{tr("Video yok; ana sayfa videosuz görünüyor.")}</Empty>}
        <Field label={tr("Yeni videonun adresi")} hint={tr(".mp4 veya .webm ile biten adres. Kısa ve en fazla 1920×1080 bir video seçin; büyük dosya sayfayı yavaşlatır.")}>
          <input
            className="kb-input"
            inputMode="url"
            placeholder="https://…/video.mp4"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault(); // Enter formu göndermez, videoyu listeye ekler
              void add();
            }}
          />
        </Field>
        <Button type="button" size="sm" variant="secondary" disabled={checking || !address.trim()} onClick={add}>
          {checking ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} {checking ? tr("Denetleniyor…") : tr("Video ekle")}
        </Button>
        <Button type="submit" className="w-full" disabled={busy || checking}>
          {tr("Kaydet")}
        </Button>
      </form>
    </Modal>
  );
}

// ---------- "Kampüsten" fotoğrafları ----------
/** i. öğe bir sıra öne geçer */
const raise = <T,>(list: T[], i: number) => [...list.slice(0, i - 1), list[i], list[i - 1], ...list.slice(i + 1)];
const icon = "kb-ring shrink-0 rounded-lg p-2 text-soft hover:bg-wash2 hover:text-ink disabled:opacity-40";
const UpButton = ({ first, label, onClick }: { first: boolean; label: string; onClick: () => void }) => (
  <button type="button" className={icon} disabled={first} aria-label={label} title={tr("Öne al")} onClick={onClick}>
    <ArrowUp size={16} />
  </button>
);
const RemoveButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" className={icon} aria-label={label} title={tr("Çıkar")} onClick={onClick}>
    <X size={16} />
  </button>
);

const Thumb = ({ photo }: { photo: Photo }) => (
  // eslint-disable-next-line @next/next/no-img-element -- depolama adresi
  <img src={photo.src} alt="" loading="lazy" className="aspect-[3/2] w-full rounded-lg bg-wash object-cover" />
);

const MAX_PHOTOS = 12;

function PhotosForm({ onClose }: { onClose: () => void }) {
  const { site } = useApp();
  const { busy, err, submit } = useForm();
  const [list, setList] = useState(site.photos);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState("");
  async function add(files: File[]) {
    const room = MAX_PHOTOS - list.length;
    setUploading(true);
    setMsg("");
    try {
      for (const f of files.slice(0, room)) {
        const src = await uploadFile(f, "club-media");
        setList((p) => [...p, { src, alt: "" }]);
      }
      if (files.length > room) setMsg(tr("En fazla 12 fotoğraf eklenebilir; fazlası alınmadı."));
    } catch (x) {
      setMsg(errMsg(x));
    } finally {
      setUploading(false);
    }
  }
  const save = () => api.superSaveSite({ photos: list.map((p) => ({ src: p.src, alt: p.alt.trim() })) });
  return (
    <Modal open onClose={onClose} size="lg" title={tr("“Kampüsten” fotoğrafları")}>
      <form className="space-y-4" onSubmit={submit(save, tr("Fotoğraflar kaydedildi."), onClose)}>
        <ErrorBox>{err || msg}</ErrorBox>
        <p className="text-sm text-soft">{tr("Açıklamaları görme engelli ziyaretçiler duyar; diğer dillerdeki karşılıklarını Metinler sekmesinden yazabilirsiniz.")}</p>
        <ul className="divide-y divide-line">
          {list.map((p, i) => (
            <li key={p.src} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 sm:flex-nowrap">
              <span className="w-24 shrink-0">
                <Thumb photo={p} />
              </span>
              <span className="order-last basis-full sm:order-none sm:min-w-0 sm:flex-1">
                <Field label={tr("Fotoğraf {n}: açıklama", { n: i + 1 })} required>
                  <input
                    className="kb-input"
                    value={p.alt}
                    onChange={(e) => setList(list.map((x, k) => (k === i ? { ...x, alt: e.target.value } : x)))}
                    minLength={3}
                    maxLength={200}
                    required
                  />
                </Field>
              </span>
              <UpButton first={i === 0} label={tr("Fotoğraf {n}, öne al", { n: i + 1 })} onClick={() => setList(raise(list, i))} />
              <RemoveButton label={tr("Fotoğraf {n}, çıkar", { n: i + 1 })} onClick={() => setList(list.filter((x) => x !== p))} />
            </li>
          ))}
        </ul>
        {list.length === 0 && <Empty>{tr("Fotoğraf yok; bölüm ana sayfada görünmüyor.")}</Empty>}
        <UploadButton multiple label={tr("Fotoğraf ekle")} busy={uploading} onFiles={add} />
        <Button type="submit" className="w-full" disabled={busy || uploading}>
          {tr("Kaydet")}
        </Button>
      </form>
    </Modal>
  );
}

// ===================== METİNLER =====================
/** Listede önce gelen, en çok değiştirilecek metinler ve sitedeki yerleri */
const FEATURED: Partial<Record<Key, Key>> = {
  "KOSTÜ’de kulüpler ve etkinlikler": "Ana sayfa başlığı",
  "Kulüplere başvurun, servisli etkinliklere kaydolun, yoklamanızı QR ile verin.": "Ana sayfa tanıtım yazısı",
  "KOSTÜ Base": "Sitenin adı",
  "Kocaeli Sağlık ve Teknoloji Üniversitesi · Öğrenci Kulüpleri Portalı": "Sitenin adının altındaki yazı",
  "Kulüpler, etkinlikler ve ortak alanlar tek hesapta": "Giriş sayfası başlığı",
  "Öğrenciler numarasıyla, danışmanlar ve SKS kurumsal e-postasıyla girer.": "Giriş sayfası yazısı",
  "Öğrenci kulüpleri, etkinlikler ve ortak alanlar için kampüs portalı. YZM319 Web Programlama dönem projesi.": "Sayfaların altındaki yazı",
  "Kulüplerin kuruluşu, etkinlik onayı, kültür, spor ve sağlık hizmetleri için başvuru yeri.": "Ana sayfadaki SKS yazısı",
};
type Dict = Record<string, readonly string[]>;

/** Sitedeki her yazı: başlık, düğme, rehber, uyarı. Sözlük büyük olduğu için bu sekme açılınca iner. */
export function Texts() {
  const { data, site } = useApp();
  const [dict, setDict] = useState<Dict | null>(null);
  const [err, setErr] = useState("");
  const [only, setOnly] = useState(false);
  const [edit, setEdit] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    import("../lib/dict")
      .then(({ DICT, MESSAGES }) => {
        // İçine değer yazılmış uyarı ("Kulüp adı zorunludur.") kalıbıyla eşleşmez; bu kalıplar listeye alınmaz
        if (alive) setDict(Object.fromEntries(Object.entries(DICT).filter(([k]) => !k.includes("{") || !Object.hasOwn(MESSAGES, k))));
      })
      .catch((e) => alive && setErr(errMsg(e)));
    return () => {
      alive = false;
    };
  }, []);
  if (!dict) return err ? <ErrorBox>{err}</ErrorBox> : <Empty>{tr("Yükleniyor…")}</Empty>;

  const texts = textsOf(data.site);
  // Süper adminin eklediği seçenek ve açıklamalar sözlükte yoktur; diğer dillerdeki karşılıkları da buradan yazılır
  const own = [...site.list_faculties, ...site.list_club_categories, ...site.list_event_categories, ...site.photos.map((p) => p.alt)];
  const keys = only ? Object.keys(texts) : [...new Set([...Object.keys(texts), ...Object.keys(FEATURED), ...own, ...Object.keys(dict)])];
  const where = (k: string) => trx(FEATURED[k as Key]);
  return (
    <div className="space-y-4">
      <p className="text-mute text-sm">{tr("Sitedeki her başlığı, düğmeyi, rehber metnini ve uyarıyı burada arayıp dört dilde değiştirebilirsiniz.")}</p>
      <Records
        items={keys}
        text={(k) => [k, where(k), ...Object.values(texts[k] ?? {}), ...(dict[k] ?? [])]}
        label={tr("Sitede geçen bir yazıyı arayın")}
        filter={
          <label className="flex items-center gap-2 text-sm text-soft">
            <input type="checkbox" className="accent-brand" checked={only} onChange={(e) => setOnly(e.target.checked)} /> {tr("Yalnızca değiştirilenler")}
          </label>
        }
        head={[tr("Metin"), tr("İşlem")]}
        empty={tr("Eşleşen metin yok.")}
        row={(k) => [
          k,
          <Name
            key="t"
            title={texts[k]?.tr ?? k}
            sub={
              texts[k] ? (
                <>
                  <Badge tone="sky">{tr("Değiştirildi")}</Badge> {k}
                </>
              ) : (
                where(k)
              )
            }
          />,
          <Actions key="a" name={k} onEdit={() => setEdit(k)}>
            {texts[k] && <ResetButton setting={textKey(k)} name={k} />}
          </Actions>,
        ]}
      />
      {edit && <TextForm source={edit} own={texts[edit]} dict={dict[edit]} onClose={() => setEdit(null)} />}
    </div>
  );
}

function TextForm({
  source,
  own,
  dict = [source, source, source],
  onClose,
}: {
  source: string;
  own?: Partial<Record<Lang, string>>;
  dict?: readonly string[];
  onClose: () => void;
}) {
  const { busy, err, submit } = useForm();
  const base: Record<Lang, string> = { tr: source, az: dict[0], en: dict[1], ru: dict[2] };
  const [f, setF] = useState({ ...base, ...own });
  const langs = Object.keys(LANGS) as Lang[];
  const marks = source.match(/\{\w+\}/g) ?? [];
  const save = async () => {
    const next = langs.map((l) => [l, f[l].trim()] as const).filter(([l, v]) => v && v !== base[l]);
    if (next.some(([, v]) => marks.some((m) => !v.includes(m)))) throw new Error("Süslü parantezli bölümleri silmeyin; yerlerine sayı veya ad yazılır.");
    await api.superSaveSite({ [textKey(source)]: next.length ? Object.fromEntries(next) : null });
  };
  return (
    <Modal open onClose={onClose} size="lg" title={tr("Metni değiştir")}>
      <form className="space-y-3" onSubmit={submit(save, tr("Metin kaydedildi."), onClose)}>
        <ErrorBox>{err}</ErrorBox>
        <p className="text-sm text-soft">
          {tr("Boş bıraktığınız dil varsayılan metnine döner.")}
          {marks.length > 0 && ` ${tr("Metindeki {x} yerine sitede değişen değer yazılır; onu silmeyin.", { x: marks.join(", ") })}`}
        </p>
        {langs.map((l) => (
          <Field key={l} label={LANGS[l]}>
            <textarea lang={l} className="kb-input" rows={base[l].length > 90 ? 3 : 2} maxLength={3000} value={f[l]} onChange={(e) => setF({ ...f, [l]: e.target.value })} />
          </Field>
        ))}
        <Button type="submit" className="w-full" disabled={busy}>
          {tr("Kaydet")}
        </Button>
      </form>
    </Modal>
  );
}

// ===================== İLETİŞİM, BAĞLANTILAR VE LİSTELER =====================
const GROUPS: [title: Key, keys: InfoKey[]][] = [
  ["İletişim", ["address", "phone", "email", "link_map"]],
  ["Üniversitenin sosyal medya hesapları", ["link_instagram", "link_x", "link_linkedin", "link_youtube"]],
  ["Resmî bağlantılar", ["link_site", "link_sks", "link_directive", "link_form", "link_calendar", "link_news", "link_announcements", "link_library", "link_units"]],
];
const INFO = GROUPS.flatMap(([, keys]) => keys);
const LISTS: ListKey[] = ["list_faculties", "list_club_categories", "list_event_categories"];

export function Info() {
  const { data } = useApp();
  // Kayıttan sonra form baştan kurulur: boş bırakılan alan varsayılan değeriyle görünür
  return <InfoForm key={JSON.stringify(data.site.filter((r) => [...INFO, ...LISTS].includes(r.key as InfoKey)))} />;
}

function InfoForm() {
  const { site } = useApp();
  const { busy, err, submit } = useForm();
  const [f, setF] = useState(() => Object.fromEntries([...INFO.map((k) => [k, site[k]]), ...LISTS.map((k) => [k, site[k].join("\n")])]) as Record<InfoKey | ListKey, string>);
  const set = (k: InfoKey | ListKey) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = async () => {
    const info = parse(siteInfoSchema, Object.fromEntries(INFO.map((k) => [k, f[k]])));
    const lists = LISTS.map((k) => {
      const list = [
        ...new Set(
          f[k]
            .split("\n")
            .map((x) => x.trim())
            .filter(Boolean),
        ),
      ];
      if (list.length > 60 || list.some((x) => x.length < 2 || x.length > 120)) throw new Error("Bir listede en fazla 60 satır olabilir; satırlar 2 ile 120 karakter arasındadır.");
      return [k, list] as const;
    });
    // Yalnızca değişen ayar gönderilir; boş veya varsayılanla aynı değer ayarı siler
    const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    const next = [...INFO.map((k) => [k, info[k]] as const), ...lists]
      .map(([k, v]) => [k, v.length ? v : SITE[k]] as [SiteKey, unknown])
      .filter(([k, v]) => !same(v, site[k]))
      .map(([k, v]) => [k, same(v, SITE[k]) ? null : v]);
    if (next.length) await api.superSaveSite(Object.fromEntries(next));
  };
  return (
    <form className="space-y-6" onSubmit={submit(save, tr("Site bilgileri kaydedildi."), () => undefined)}>
      <ErrorBox>{err}</ErrorBox>
      <p className="text-mute text-sm">
        {tr(
          "Bu bilgiler ana sayfada, sayfaların altında, rehberde ve formlarda kullanılır. Boş bıraktığınız alan varsayılan değerine döner. Kişisel e-posta veya telefon yazmayın.",
        )}
      </p>
      {GROUPS.map(([title, keys]) => (
        <Card key={title} className="p-5">
          <h2 className="mb-3 font-bold text-ink">{trx(title)}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {keys.map((k) => (
              <Field key={k} label={trx(SITE_LABELS[k])}>
                <input
                  type={k === "email" ? "email" : k === "phone" ? "tel" : k === "address" ? "text" : "url"}
                  className="kb-input"
                  placeholder={SITE[k]}
                  value={f[k]}
                  onChange={set(k)}
                />
              </Field>
            ))}
          </div>
        </Card>
      ))}
      <Card className="p-5">
        <h2 className="mb-1 font-bold text-ink">{tr("Seçenek listeleri")}</h2>
        <p className="text-mute mb-3 text-sm">{tr("Formlarda çıkan seçenekler; her satıra bir tane yazın. Listeden çıkardığınız seçenek eski kayıtlarda kalır.")}</p>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          {LISTS.map((k) => (
            <Field key={k} label={trx(SITE_LABELS[k])}>
              <textarea className="kb-input" rows={9} value={f[k]} onChange={set(k)} />
            </Field>
          ))}
        </div>
      </Card>
      <Button type="submit" disabled={busy}>
        {tr("Değişiklikleri kaydet")}
      </Button>
    </form>
  );
}
