import type { Metadata } from "next";
import { LangBoot } from "../../components/prefs";
import { getPublicData } from "../../lib/public-data";
import { siteOf } from "../../lib/site";
import { ClubPage } from "./ClubPage";

const active = async () => ((await getPublicData().catch(() => null))?.clubs ?? []).filter((c) => c.status === "ACTIVE");

/** Aktif kulüpler derlemede hazırlanır, sonradan açılanlar ilk istekte. Liste boş olamaz; "0" hiçbir kulübün adresi değildir. */
export async function generateStaticParams() {
  return [{ slug: "0" }, ...(await active()).map((c) => ({ slug: c.slug ?? String(c.id) }))];
}

export async function generateMetadata({ params }: PageProps<"/clubs/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const club = (await active()).find((c) => c.slug === slug || String(c.id) === slug);
  if (!club) return { title: "Kulüp", robots: { index: false } };
  const description = club.description?.slice(0, 180) ?? "KOSTÜ öğrenci kulübü";
  return { title: club.name, description, openGraph: { title: club.name, description, images: [siteOf((await getPublicData()).site).image_poster] } };
}

export default async function Page({ params }: PageProps<"/clubs/[slug]">) {
  const { slug } = await params;
  return (
    <>
      <ClubPage slug={slug} />
      <LangBoot />
    </>
  );
}
