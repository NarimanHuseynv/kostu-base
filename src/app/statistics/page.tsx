import type { Metadata } from "next";
import { StatisticsView } from "./StatisticsView";
import { LangBoot } from "../components/prefs";

export const metadata: Metadata = { title: "İstatistikler", description: "KOSTÜ öğrenci kulüplerinin etkinlik, üye ve katılım istatistikleri." };

export default function Page() {
  return (
    <>
      <StatisticsView />
      <LangBoot />
    </>
  );
}
