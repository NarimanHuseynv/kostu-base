import type { Metadata } from "next";
import { NotFoundView } from "./components/NotFound";
import { LangBoot } from "./components/prefs";

export const metadata: Metadata = { title: "Sayfa bulunamadı" };

export default function NotFound() {
  return (
    <>
      <NotFoundView />
      <LangBoot />
    </>
  );
}
