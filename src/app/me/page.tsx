import type { Metadata } from "next";
import { LangBoot } from "../components/prefs";
import { MePage } from "./MePage";

export const metadata: Metadata = { title: "Profilim" };

export default function Page() {
  return (
    <>
      <MePage />
      <LangBoot />
    </>
  );
}
