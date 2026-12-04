import { useEffect, useRef, useState } from "react";
import { api, type BackupFile } from "../lib/api";

const TABLE_LABELS: Record<string, string> = {
  user_profile: "Profil (MR, HR, kontrol)",
  wishlist_targets: "Target Wishlist",
  wishlist_material_progress: "Progres material",
  unlock_progress: "Centang Unlocks",
  canteen_progress: "Bahan Canteen",
  guiding_lands_levels: "Level Guiding Lands",
  user_settings: "Pengaturan lain",
};

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Backup / restore of the hunter's own data, plus the PWA install button (Fase 4). */
export function DataAppPanel() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<BackupFile | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if (window.matchMedia?.("(display-mode: standalone)").matches) setInstalled(true);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setMessage(null);
    setPending(null);
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text()) as BackupFile;
      if (data.format !== "hunters-ledger-backup" || !data.tables) throw new Error("format");
      setPending(data);
    } catch {
      setMessage({ tone: "error", text: "File ini bukan backup Hunter's Ledger." });
    } finally {
      e.target.value = "";
    }
  };

  const restore = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      const r = await api.restoreBackup(pending);
      setPending(null);
      setMessage({
        tone: "ok",
        text: `Data dipulihkan. Salinan data sebelumnya disimpan di storage/${r.safety_copy}. Halaman dimuat ulang...`,
      });
      setTimeout(() => window.location.reload(), 1800);
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "Restore gagal." });
    } finally {
      setBusy(false);
    }
  };

  const install = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setInstallEvent(null);
  };

  const secure = typeof window !== "undefined" && window.isSecureContext;

  return (
    <section className="paper-card two-col-grid" aria-label="Backup Data dan Aplikasi">
      <div className="stack-sm">
        <h3>Backup Data Pribadi</h3>
        <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)", margin: 0 }}>
          Satu file JSON berisi profil, wishlist, progres material, centang Unlocks dan Canteen, serta level Guiding Lands.
          Data game dan panduan tidak ikut karena bisa dibangun ulang.
        </p>
        <div className="row-wrap">
          <a className="btn btn-primary" href="/api/backup" download>
            Unduh backup
          </a>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()} disabled={busy}>
            Pulihkan dari file
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onFile} />
        </div>
        {pending ? (
          <div className="inset-panel stack-sm" style={{ gap: "0.4rem" }}>
            <strong>Backup tanggal {new Date(pending.exported_at).toLocaleString("id-ID")}</strong>
            <ul style={{ margin: 0, paddingLeft: "1.15rem", fontSize: "var(--text-sm)" }}>
              {Object.entries(TABLE_LABELS).map(([k, label]) => (
                <li key={k}>
                  {label}: {pending.tables[k]?.length ?? 0} baris
                </li>
              ))}
            </ul>
            <p className="step-detail" style={{ margin: 0 }}>
              Semua data pribadi saat ini akan diganti isi file ini. Salinan data sekarang disimpan dulu di folder
              storage/backups.
            </p>
            <div className="row-wrap">
              <button type="button" className="btn btn-primary" onClick={restore} disabled={busy}>
                {busy ? "Memulihkan..." : "Ganti dengan backup ini"}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setPending(null)} disabled={busy}>
                Batal
              </button>
            </div>
          </div>
        ) : null}
        {message ? (
          <p className={message.tone === "ok" ? "backup-msg backup-ok" : "backup-msg backup-error"} role="status">
            {message.text}
          </p>
        ) : null}
      </div>

      <div className="stack-sm">
        <h3>Pasang sebagai Aplikasi</h3>
        {installed ? (
          <p style={{ fontSize: "var(--text-sm)", margin: 0 }}>Hunter's Ledger sedang berjalan sebagai aplikasi terpasang.</p>
        ) : installEvent ? (
          <>
            <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)", margin: 0 }}>
              Buka Hunter's Ledger di jendela sendiri tanpa bilah browser. Server di PC tetap harus berjalan.
            </p>
            <div className="row-wrap">
              <button type="button" className="btn btn-moss" onClick={install}>
                Pasang aplikasi
              </button>
            </div>
          </>
        ) : secure ? (
          <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)", margin: 0 }}>
            Jika tombol pasang tidak muncul, gunakan ikon pasang di bilah alamat browser (Chrome atau Edge). Server di PC
            tetap harus berjalan.
          </p>
        ) : (
          <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)", margin: 0 }}>
            Halaman ini dibuka lewat alamat Wi-Fi biasa (http), jadi browser tidak mengizinkan pemasangan aplikasi penuh.
            Gunakan menu browser "Tambahkan ke Layar Utama" untuk membuat pintasan.
          </p>
        )}
      </div>
    </section>
  );
}
