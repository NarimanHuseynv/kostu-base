import type { Metadata } from "next";
import { LangBoot } from "../components/prefs";
import { ReservationsPage } from "./ReservationsPage";

export const metadata: Metadata = { title: "Mekân ve ekipman" };

export default function Page() {
  return (
    <>
      <ReservationsPage />
      <LangBoot />
    </>
  );
}
