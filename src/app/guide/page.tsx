import type { Metadata } from "next";
import { LangBoot } from "../components/prefs";
import { GuidePage } from "./GuidePage";

export const metadata: Metadata = {
  title: "Rehber",
  description: "KOSTÜ’de öğrenci kulübü kurma, etkinlik açma ve üyelik adımları; yönerge, belgeler ve SKS iletişim bilgileri.",
};

export default function Page() {
  return (
    <>
      <GuidePage />
      <LangBoot />
    </>
  );
}
