import type { Metadata } from "next";
import { AnnouncementsPage } from "./AnnouncementsPage";
import { LangBoot } from "../components/prefs";

export const metadata: Metadata = { title: "Duyurular", description: "SKS Daire Başkanlığı ve öğrenci kulüplerinin duyuruları." };

export default function Page() {
  return (
    <>
      <AnnouncementsPage />
      <LangBoot />
    </>
  );
}
