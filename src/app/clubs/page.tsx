import type { Metadata } from "next";
import { LangBoot } from "../components/prefs";
import { ClubsPage } from "./ClubsPage";

export const metadata: Metadata = {
  title: "Kulüpler",
  description: "KOSTÜ öğrenci kulüpleri: yönetim kadrosu, komiteler, faaliyet alanları, iletişim adresleri ve üyelik başvurusu.",
};

export default function Page() {
  return (
    <>
      <ClubsPage />
      <LangBoot />
    </>
  );
}
