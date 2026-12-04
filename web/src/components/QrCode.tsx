import { useMemo } from "react";
import { encodeQr } from "../lib/qr";

/** Offline QR code rendered as crisp SVG (quiet zone 4 modules, ink on paper for reliable phone scanning). */
export function QrCode({ value, size = 168, label }: { value: string; size?: number; label: string }) {
  const qr = useMemo(() => {
    try {
      return encodeQr(value);
    } catch {
      return null;
    }
  }, [value]);

  if (!qr) {
    return <span style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>Alamat terlalu panjang untuk QR.</span>;
  }

  const border = 4;
  const dim = qr.size + border * 2;
  let path = "";
  qr.modules.forEach((row, y) => {
    row.forEach((dark, x) => {
      if (dark) path += `M${x + border},${y + border}h1v1h-1z`;
    });
  });

  return (
    <svg
      role="img"
      aria-label={label}
      width={size}
      height={size}
      viewBox={`0 0 ${dim} ${dim}`}
      shapeRendering="crispEdges"
      className="qr-code"
    >
      <rect width={dim} height={dim} fill="#F7F3E9" />
      <path d={path} fill="#231E18" />
    </svg>
  );
}
