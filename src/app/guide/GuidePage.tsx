"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronDown, ExternalLink, FileText, Mail, MapPin, Phone } from "lucide-react";
import { tr } from "../lib/i18n";
import { telHref } from "../lib/site";
import { useApp } from "../components/ctx";
import { EditLink } from "../components/site";
import { Card, SectionTitle } from "../components/ui";
import { topics } from "./topics";

/** Numaralı adımlar */
const Steps = ({ items }: { items: string[] }) => (
  <ol className="space-y-3">
    {items.map((x, i) => (
      <li key={x} className="flex gap-3">
        <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-pick text-sm font-bold text-link ring-1 ring-pick-line">
          {i + 1}
        </span>
        <span className="min-w-0 pt-0.5">{x}</span>
      </li>
    ))}
  </ol>
);

const Rules = ({ items }: { items: string[] }) => (
  <ul className="list-disc space-y-2 pl-5 marker:text-link">
    {items.map((x) => (
      <li key={x}>{x}</li>
    ))}
  </ul>
);

const Go = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="kb-ring mt-4 inline-block rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hi">
    {children}
  </Link>
);

/** Yönergenin ve portalın kısa anlatımı. Metinler özettir; bağlayıcı olan SKS'nin yayımladığı yönergedir. */
export function GuidePage() {
  const { staffClubIds, site } = useApp();
  const list = topics();
  const body: Record<string, ReactNode> = {
    "kulup-kurma": (
      <>
        <p className="mb-4">{tr("Kuruluş başvuruları ekim ve şubat aylarında alınır.")}</p>
        <Steps
          items={[
            tr("En az 10 kurucu öğrenci ve danışmanlığı kabul eden bir öğretim elemanı bulun."),
            tr("Yönergenin eklerini hazırlayın: kuruluş formu (EK-1), tüzük (EK-2), yıllık faaliyet planı (EK-3), danışman kabul belgesi (EK-4)."),
            tr("Kulüpler sayfasında “Kulüp kur” düğmesine basın, formu doldurun ve tüzüğü PDF olarak yükleyin."),
            tr("Başvuru önce danışmana, sonra SKS’ye gider. Düzeltme istenirse bildirim alır, aynı başvuruyu düzeltip yeniden gönderirsiniz."),
            tr("Onaydan sonra 15 gün içinde ilk genel kurulu toplayın ve yönetim kadrosunu kulüp panelinden atayın."),
          ]}
        />
        <Go href="/clubs">{tr("Kulüpler sayfasına git")}</Go>
      </>
    ),
    "etkinlik-acma": (
      <>
        <Steps
          items={[
            tr("Kulüp panelinin “Etkinlikler” sekmesinden talep açın. Yönerge, talebin en az 15 gün önce verilmesini ister."),
            tr("Salon seçerseniz doluluk anında denetlenir ve salon SKS onayıyla ayrılır. Ekipmanı “Mekân ve ekipman” sayfasından isteyin."),
            tr("Talep danışman ve SKS onayından geçince yayımlanır; kulüp üyelerine bildirim gider."),
            tr("QR yoklamayı etkinlikten 30 dakika önce açabilirsiniz. Kod sürekli yenilenir."),
            tr("Şehir dışı gezi ve sponsorluk için ayrıca yazılı izin alın."),
          ]}
        />
        {staffClubIds.length > 0 && <Go href="/panel?t=events">{tr("Kulüp paneline git")}</Go>}
      </>
    ),
    "etkinlik-sonrasi": (
      <Steps
        items={[
          tr("Kulüp başkanı veya yardımcısı 15 iş günü içinde sonuç bildirimini (EK-6) panelden doldurur."),
          tr("SKS bildirimi inceler. Bildirimi geciken kulübün yeni talepleri bekletilebilir."),
          tr("Fotoğrafları ve YouTube ile Instagram videosunun bağlantısını panelde etkinliğin “Fotoğraf ve video” düğmesinden ekleyin."),
          tr("Yoklaması alınan öğrenciler etkinliği değerlendirir ve doğrulanabilir katılım belgesini indirir."),
        ]}
      />
    ),
    yonetim: (
      <Rules
        items={[
          tr("Yönetim kurulu en az 5 asıl ve 2 yedek üyedir: başkan, başkan yardımcısı, sekreter, sayman ve üyeler. Görev süresi bir yıldır."),
          tr("Bir kulübün yönetimindeki öğrenci başka kulübün yönetiminde yer alamaz."),
          tr("Denetim kurulu en az 2 asıl ve 1 yedek üyeden oluşur."),
          tr("Genel kurul her yıl ekimde, 15 gün önceden duyurularak toplanır. Yönetim kurulu her dönem en az 2 kez toplanır."),
          tr("Kulüp üye kayıt, karar ve demirbaş defteri tutar. Üye listesi ve zimmet kaydı portaldan alınabilir."),
        ]}
      />
    ),
    kurallar: (
      <Rules
        items={[
          tr("Üyelerden aidat alınmaz, kulüp ticari faaliyet yapamaz."),
          tr("Üyelik yalnızca KOSTÜ öğrencilerine açıktır ve kimseye ayrımcılık yapılamaz."),
          tr("Kulüp amblemi ve üniversite logosu üniversite onayı olmadan kullanılamaz."),
          tr("Üst üste iki genel kurula katılmayan üyenin üyeliği düşer."),
          tr("Faaliyet göstermeyen kulüp uyarılır; durum bir yıl sürerse kapatılabilir."),
        ]}
      />
    ),
    ogrenciler: (
      <Steps
        items={[
          tr("Etkinliğe kaydolurken gidiş ve dönüş ulaşımını ayrı seçin. Kontenjan doluysa yedek listeye girersiniz."),
          tr("Kaydınızı bir kez iptal edebilirsiniz; aynı etkinliğe yeniden kaydolamazsınız."),
          tr("Etkinlikte “QR okut” ile yoklama verin. Sonra değerlendirme yapabilir ve katılım belgenizi indirebilirsiniz."),
          tr("Takvim aboneliğiyle onaylı etkinlikler telefonunuzun takvimine kendiliğinden gelir."),
        ]}
      />
    ),
    sss: (
      <div className="divide-y divide-line">
        {[
          [tr("Şifremi unuttum, ne yapmalıyım?"), tr("Giriş formundaki “Şifremi unuttum” bağlantısını kullanın. Yenileme bağlantısı kurumsal e-postanıza gelir.")],
          [tr("Talebim ne zaman onaylanır?"), tr("Süreyi danışman ve SKS belirler. Üç günü geçen talep için portal onlara hatırlatma gönderir.")],
          [tr("Ret gerekçesini kim görür?"), tr("Yalnızca SKS, kulübün danışmanı, kulüp başkanı ve başkan yardımcısı görür.")],
          [tr("Aynı saatte iki etkinliğe kaydolabilir miyim?"), tr("Hayır. Etkinlik kartında çakışma uyarısı görürsünüz.")],
          [tr("Salonu kim ayırtabilir?"), tr("Kulüp başkanı ve yardımcısı, komite başkanları, akademik danışmanlar ve SKS.")],
          [tr("Birden çok kulübe üye olabilir miyim?"), tr("Evet. Yalnızca yönetim görevi tek kulüple sınırlıdır.")],
        ].map(([q, a]) => (
          <details key={q} className="group py-3 first:pt-0 last:pb-0">
            <summary className="kb-ring flex list-none items-center justify-between gap-3 rounded font-semibold text-ink [&::-webkit-details-marker]:hidden">
              {q}
              <ChevronDown size={18} className="shrink-0 text-mute transition group-open:rotate-180" />
            </summary>
            <p className="mt-2">{a}</p>
          </details>
        ))}
      </div>
    ),
    kvkk: (
      <>
        <Rules
          items={[
            tr("Portal adınızı, öğrenci numaranızı, bölümünüzü ve kurumsal e-postanızı kulüp ve etkinlik işlemleri için tutar."),
            tr("Numaranız ve e-postanız herkese açık sayfalarda görünmez. Bunları yalnızca SKS ile kulübünüzün ve kaydolduğunuz etkinliğin yetkilileri görür."),
            tr("Profil sayfasından verilerinizi indirebilir, düzeltebilir ve hesabınızı kapatabilirsiniz."),
            tr("Bir videoyu oynatmadığınız sürece YouTube ve Instagram’a hiçbir bilginiz gitmez."),
            tr("Ana sayfadaki tanıtım videoları üniversitenin kendi sitesinden gelir. Üst menüdeki video düğmesiyle kapatabilirsiniz."),
            tr("Fotoğraf ve video yayımlamadan önce görünen kişilerin iznini alın."),
          ]}
        />
        <Go href="/me">{tr("Profil sayfasına git")}</Go>
      </>
    ),
    belgeler: (
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <ul className="space-y-3">
          {[
            [site.link_directive, tr("Öğrenci kulüpleri yönergesi")],
            [site.link_form, tr("Etkinlik talep formu")],
            [site.link_sks, tr("SKS Daire Başkanlığı sayfası")],
          ].map(([href, l]) => (
            <li key={l}>
              <a href={href} target="_blank" rel="noreferrer" className="kb-ring inline-flex items-center gap-2 rounded text-link hover:underline">
                <FileText size={16} className="shrink-0" /> {l} <ExternalLink size={13} className="shrink-0" />
              </a>
            </li>
          ))}
        </ul>
        <address className="space-y-3 not-italic">
          <a href={site.link_map} target="_blank" rel="noreferrer" className="kb-ring flex items-start gap-2 rounded text-link hover:underline">
            <MapPin size={16} className="mt-1 shrink-0" /> <span className="min-w-0">{site.address}</span>
          </a>
          <a href={telHref(site.phone)} className="kb-ring flex w-fit items-center gap-2 rounded text-link hover:underline">
            <Phone size={16} className="shrink-0" /> {site.phone}
          </a>
          <a href={`mailto:${site.email}`} className="kb-ring flex w-fit items-center gap-2 rounded text-link hover:underline">
            <Mail size={16} className="shrink-0" /> <span className="min-w-0">{site.email}</span>
          </a>
        </address>
      </div>
    ),
  };
  return (
    <div className="space-y-6">
      <SectionTitle
        page
        title={tr("Kulüp rehberi")}
        subtitle={tr("KOSTÜ Öğrenci Kulüpleri Yönergesi’nin kısa özeti ve portalın kullanımı. Bağlayıcı olan yönergenin kendisidir.")}
        action={<EditLink part="texts" label={tr("Metinleri düzenle")} />}
      />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <nav aria-label={tr("Rehber bölümleri")} className="kb-card p-3 lg:sticky lg:top-36">
          <ul className="flex flex-wrap gap-1 lg:block lg:space-y-0.5">
            {list.map((t) => (
              <li key={t.id}>
                <a href={`#${t.id}`} className="kb-ring block rounded-lg px-3 py-1.5 text-sm font-medium text-soft hover:bg-wash hover:text-ink">
                  {t.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="space-y-5">
          {list.map((t) => (
            <section key={t.id} id={t.id} aria-labelledby={`${t.id}-b`} className="scroll-mt-32 lg:scroll-mt-36">
              <Card className="p-5 text-soft sm:p-6">
                <h2 id={`${t.id}-b`} className="mb-4 text-lg font-bold text-ink">
                  {t.title}
                </h2>
                {body[t.id]}
              </Card>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
