import type { Metadata } from "next";
import { LangBoot } from "../components/prefs";
import { AdvisorPage } from "./AdvisorPage";

export const metadata: Metadata = { title: "Danışman paneli" };

export default function Page() {
  return (
    <>
      <AdvisorPage />
      <LangBoot />
    </>
  );
}
