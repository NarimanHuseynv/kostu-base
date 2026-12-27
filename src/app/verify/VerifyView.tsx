"use client";

import { useState } from "react";
import { BadgeCheck, CircleX } from "lucide-react";
import { api } from "../lib/api";
import { fmtRange } from "../lib/constants";
import { tr } from "../lib/i18n";
import { errMsg, useApp } from "../components/ctx";
import { UrlParam } from "../components/url";
import { Button, Card, ErrorBox, Facts, Field, SectionTitle } from "../components/ui";

type Found = Awaited<ReturnType<typeof api.verifyCertificate>>[number];

/** Katılım belgesindeki kodu veya karekodu doğrular; giriş gerektirmez */
export function VerifyView() {
  useApp(); // dil değişince yeniden çizilir
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState<{ found?: Found } | null>(null);
  async function check(v: string) {
    setBusy(true);
    setErr("");
    setResult(null);
    try {
      setResult({ found: (await api.verifyCertificate(v.trim()))[0] });
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  }
  const found = result?.found;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <SectionTitle page title={tr("Belge doğrulama")} subtitle={tr("KOSTÜ Base’in verdiği katılım belgesinin gerçek olup olmadığını denetleyin.")} />
      <UrlParam
        name="code"
        onValue={(v) => {
          setCode(v);
          void check(v);
        }}
      />
      <Card className="p-5">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void check(code);
          }}
        >
          <ErrorBox>{err}</ErrorBox>
          <Field label={tr("Doğrulama kodu")} required hint={tr("Belgenin sağ altında yazar; karekodu okutursanız kendiliğinden dolar.")}>
            <input
              className="kb-input font-mono uppercase"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="123-ABCDEF123456"
              autoComplete="off"
              spellCheck={false}
              required
            />
          </Field>
          <Button type="submit" disabled={busy || !code.trim()}>
            {busy ? tr("Denetleniyor…") : tr("Doğrula")}
          </Button>
        </form>
      </Card>
      <div role="status">
        {found && (
          <Card className="space-y-4 border-ok-line p-5">
            <p className="flex items-center gap-2 text-lg font-bold text-ok">
              <BadgeCheck size={22} /> {tr("Belge geçerli")}
            </p>
            <Facts
              rows={[
                [tr("Etkinlik"), found.title],
                [tr("Kulüp"), found.club],
                [tr("Tarih"), fmtRange(found.start_time, found.end_time)],
                [tr("Katılımcı"), found.holder],
              ]}
            />
            <p className="text-mute text-sm">{tr("Kişisel verileri korumak için katılımcının adı kısaltılarak gösterilir; belgedeki adla karşılaştırın.")}</p>
          </Card>
        )}
        {result && !found && (
          <Card className="border-bad-line p-5">
            <p className="flex items-center gap-2 font-bold text-bad">
              <CircleX size={20} /> {tr("Bu kodla kayıtlı bir belge yok")}
            </p>
            <p className="text-mute mt-1 text-sm">{tr("Kodu belgedeki gibi, tire işaretiyle birlikte yazdığınızdan emin olun.")}</p>
          </Card>
        )}
      </div>
    </div>
  );
}
