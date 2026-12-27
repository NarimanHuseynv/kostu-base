import type { Metadata } from "next";
import { LangBoot } from "../components/prefs";
import { EventsView } from "./EventsPage";

export const metadata: Metadata = { title: "Etkinlikler", description: "KOSTÜ kulüplerinin yaklaşan ve tamamlanan etkinlikleri, takvim, afişler ve servisli kayıt." };

export default function Page() {
  return (
    <>
      <EventsView />
      <LangBoot />
    </>
  );
}
