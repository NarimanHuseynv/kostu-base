import type { Metadata } from "next";
import { LangBoot } from "../components/prefs";
import { VerifyView } from "./VerifyView";

export const metadata: Metadata = { title: "Belge doğrulama", description: "KOSTÜ Base katılım belgelerini kod veya karekodla doğrulayın." };

export default function Page() {
  return (
    <>
      <VerifyView />
      <LangBoot />
    </>
  );
}
