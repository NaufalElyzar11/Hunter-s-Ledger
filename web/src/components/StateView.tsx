import type { ReactNode } from "react";

export function LoadingState({ message }: { message: string }) {
  return (
    <div className="state-box" role="status" aria-live="polite">
      <p style={{ fontWeight: 600 }}>{message}</p>
      <p style={{ color: "var(--ink-secondary)", fontSize: "var(--text-sm)" }}>
        Mengambil data dari database lokal SQLite.
      </p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="state-box">
      <h3>{title}</h3>
      <p style={{ color: "var(--ink-secondary)", maxWidth: "56ch" }}>{description}</p>
      {action ? <div style={{ marginTop: "0.25rem" }}>{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = "Gagal memuat data lokal",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="state-box state-box-error" role="alert">
      <h3 style={{ color: "var(--accent-guild)" }}>{title}</h3>
      <p style={{ color: "var(--ink-primary)" }}>{message}</p>
      {onRetry ? (
        <button type="button" className="btn btn-primary" onClick={onRetry}>
          Muat Ulang
        </button>
      ) : null}
    </div>
  );
}
