"use client";

import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Camera, CameraOff, Loader2 } from "lucide-react";
import { api } from "../lib/api";
import { tr } from "../lib/i18n";
import { errMsg, useApp } from "../components/ctx";
import { Button, ErrorBox, Modal } from "../components/ui";

export function QrModal({ eventId, onClose }: { eventId: number; onClose: () => void }) {
  const { data, reload } = useApp();
  const ev = data.events.find((e) => e.id === eventId);
  const stat = data.stats.find((s) => s.event_id === eventId);
  const [qr, setQr] = useState<{ token: string; ttl: number; until: number } | null>(null);
  const [left, setLeft] = useState(0);
  const [err, setErr] = useState("");

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    async function rotate() {
      try {
        const r = await api.startAttendance(eventId);
        if (!alive) return;
        // Süre sunucudan saniye olarak gelir; cihaz saatinin yanlış olması sayacı bozmaz
        setQr({ ...r, until: Date.now() + r.ttl * 1000 });
        setLeft(r.ttl);
        setErr("");
        timer = setTimeout(rotate, r.ttl * 1000);
      } catch (e) {
        if (!alive) return;
        setQr(null);
        setErr(errMsg(e));
      }
    }
    void rotate();
    const live = setInterval(() => void reload(["stats"]).catch(() => undefined), 5000);
    return () => {
      alive = false;
      clearTimeout(timer);
      clearInterval(live);
    };
  }, [eventId, reload]);

  useEffect(() => {
    if (!qr) return;
    const t = setInterval(() => setLeft(Math.max(0, Math.ceil((qr.until - Date.now()) / 1000))), 250);
    return () => clearInterval(t);
  }, [qr]);

  const C = 2 * Math.PI * 16;
  return (
    <Modal open onClose={onClose} title={tr("QR yoklama")} size="lg">
      <p className="mb-4 text-center text-lg font-bold text-ink">{ev?.title}</p>
      <ErrorBox>{err}</ErrorBox>
      {!err && (
        <div className="grid grid-cols-1 items-center gap-6 sm:grid-cols-[auto_1fr]">
          <div className="mx-auto grid h-80 w-80 max-w-full place-items-center rounded-2xl bg-white p-4" data-testid="qr" data-token={qr?.token}>
            {qr ? <QRCodeSVG value={qr.token} size={288} level="M" className="h-auto w-full" aria-label={tr("QR yoklama")} /> : <Loader2 className="animate-spin text-navy" />}
          </div>
          <div className="space-y-5 text-center sm:text-left">
            <div className="flex items-center justify-center gap-3 sm:justify-start">
              <svg width="56" height="56" viewBox="0 0 40 40" className="-rotate-90" aria-hidden>
                <circle cx="20" cy="20" r="16" fill="none" stroke="var(--kb-wash2)" strokeWidth="4" />
                <circle
                  cx="20"
                  cy="20"
                  r="16"
                  fill="none"
                  stroke="var(--kb-c1)"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={C}
                  strokeDashoffset={C * (1 - left / (qr?.ttl ?? 20))}
                />
              </svg>
              <div>
                <p className="text-3xl font-extrabold tabular-nums text-ink" data-testid="countdown">
                  {left}
                </p>
                <p className="text-mute text-sm">{tr("saniye sonra yenilenir")}</p>
              </div>
            </div>
            <p>
              <span className="text-3xl font-extrabold tabular-nums text-ink">
                {stat?.attended_count ?? 0} / {stat?.confirmed_count ?? 0}
              </span>
              <span className="block text-sm text-mute">{tr("katılımcı yoklama verdi")}</span>
            </p>
            <p className="text-mute text-sm">{tr("Öğrenciler kendi hesaplarında “QR okut” düğmesiyle bu kodu tarar. Süresi geçen kodun fotoğrafı kabul edilmez.")}</p>
          </div>
        </div>
      )}
    </Modal>
  );
}

interface Scanner {
  stop: () => Promise<void>;
  clear: () => void;
}

export function ScanModal({ onClose }: { onClose: () => void }) {
  const { notify, reload } = useApp();
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [camera, setCamera] = useState<"off" | "starting" | "on">("off");
  const scanner = useRef<Scanner | null>(null);
  const handling = useRef(false);
  const alive = useRef(true);

  async function stopCamera() {
    const s = scanner.current;
    scanner.current = null;
    if (s) {
      try {
        await s.stop();
        s.clear();
      } catch {
        /* kamera zaten kapalı */
      }
    }
    if (alive.current) setCamera("off");
  }

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      const s = scanner.current;
      scanner.current = null;
      if (s) void s.stop().catch(() => undefined);
    };
  }, []);

  async function verify(code: string) {
    setBusy(true);
    setErr("");
    try {
      const r = await api.verifyAttendance(code.trim());
      await stopCamera();
      await reload();
      notify(tr("Yoklamanız onaylandı: {title}", { title: r.title }));
      onClose();
    } catch (e) {
      setErr(errMsg(e));
      setTimeout(() => {
        handling.current = false;
      }, 1500); // aynı kareyi peş peşe gönderme
    } finally {
      setBusy(false);
    }
  }

  async function startCamera() {
    setErr("");
    setCamera("starting");
    handling.current = false;
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const inst = new Html5Qrcode("kb-qr-reader");
      await inst.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: (w, h) => {
            const n = Math.max(50, Math.floor(Math.min(w, h) * 0.8));
            return { width: n, height: n };
          },
        },
        (decoded) => {
          if (handling.current) return;
          handling.current = true;
          void verify(decoded);
        },
        () => undefined,
      );
      if (!alive.current) return void inst.stop().catch(() => undefined);
      scanner.current = inst;
      setCamera("on");
    } catch {
      setCamera("off");
      setErr(tr("Kamera açılamadı. Tarayıcıdan kamera izni verin ya da kodu elle girin. (Kamera yalnızca HTTPS veya localhost üzerinde çalışır.)"));
    }
  }

  return (
    <Modal
      open
      onClose={() => {
        void stopCamera();
        onClose();
      }}
      title={tr("QR yoklama okut")}
      size="sm"
    >
      <ErrorBox>{err}</ErrorBox>
      <div id="kb-qr-reader" className={`w-full overflow-hidden rounded-xl bg-black ${camera === "off" ? "h-0" : "min-h-60"}`} />
      {camera === "off" ? (
        <button onClick={startCamera} className="kb-ring grid w-full place-items-center gap-1.5 rounded-xl border border-dashed border-edge bg-wash py-9 hover:bg-wash2">
          <Camera className="text-link" size={30} />
          <span className="font-semibold text-ink">{tr("Kamerayı aç")}</span>
          <span className="text-mute px-6 text-sm">{tr("Salondaki ekranda dönen kodu çerçeveye alın")}</span>
        </button>
      ) : (
        <Button variant="secondary" size="sm" className="mt-2 w-full" onClick={() => void stopCamera()} disabled={camera === "starting"}>
          {camera === "starting" ? <Loader2 className="animate-spin" size={14} /> : <CameraOff size={14} />} {camera === "starting" ? tr("Kamera açılıyor") : tr("Kamerayı kapat")}
        </Button>
      )}
      <details className="mt-4 text-sm">
        <summary className="text-soft">{tr("Kamera çalışmıyorsa kodu elle gir")}</summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void verify(token);
          }}
          className="mt-2 flex gap-2"
        >
          <input aria-label={tr("Yoklama kodu")} className="kb-input font-mono" placeholder="KB.…" value={token} onChange={(e) => setToken(e.target.value)} />
          <Button type="submit" disabled={busy || !token.trim()}>
            {tr("Onayla")}
          </Button>
        </form>
      </details>
    </Modal>
  );
}
