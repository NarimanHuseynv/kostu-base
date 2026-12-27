import type { Metadata } from "next";
import { LangBoot } from "../components/prefs";
import { SystemPage } from "./SystemPage";

export const metadata: Metadata = { title: "Sistem yönetimi" };

export default function Page() {
  return (
    <>
      <SystemPage />
      <LangBoot />
    </>
  );
}
