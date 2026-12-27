import type { Metadata } from "next";
import { LoginView } from "./LoginView";
import { LangBoot } from "../components/prefs";

export const metadata: Metadata = { title: "Giriş", description: "KOSTÜ Base giriş ve kayıt sayfası." };

export default function Page() {
  return (
    <>
      <LoginView />
      <LangBoot />
    </>
  );
}
