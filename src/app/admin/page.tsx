import type { Metadata } from "next";
import { LangBoot } from "../components/prefs";
import { AdminPage } from "./AdminPage";

export const metadata: Metadata = { title: "SKS paneli" };

export default function Page() {
  return (
    <>
      <AdminPage />
      <LangBoot />
    </>
  );
}
