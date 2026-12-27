import type { Metadata } from "next";
import { LangBoot } from "../components/prefs";
import { PanelPage } from "./PanelPage";

export const metadata: Metadata = { title: "Kulüp paneli" };

export default function Page() {
  return (
    <>
      <PanelPage />
      <LangBoot />
    </>
  );
}
