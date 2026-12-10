import { useState } from "react";
import type { ReactNode } from "react";

type Props = {
  open: boolean;
  title?: string;
  onClose: () => void;
  children: ReactNode;
};

export default function ApercuImpressionTerrasse({
  open,
  title = "Aperçu du reçu",
  onClose,
  children,
}: Props) {
  const [formatPapier, setFormatPapier] = useState<"80mm" | "A4">("80mm");

  if (!open) return null;

  return (
    <div
      className="terrasse-print-overlay"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10000,
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-start",
        overflowY: "auto",
        padding: 20,
        background: "rgba(15,23,42,.68)",
      }}
    >
      <style>{`
        @media print {
          @page {
            size: ${formatPapier === "A4" ? "A4" : "80mm auto"};
            margin: ${formatPapier === "A4" ? "10mm" : "3mm"};
          }
          body * { visibility: hidden !important; }
          #terrasse-apercu-document,
          #terrasse-apercu-document * { visibility: visible !important; }
          #terrasse-apercu-document {
            display: block !important;
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: ${formatPapier === "A4" ? "190mm" : "72mm"} !important;
            max-width: none !important;
            margin: 0 !important;
            padding: ${formatPapier === "A4" ? "0" : "2mm"} !important;
            border: 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            background: #fff !important;
            color: #000 !important;
          }
          #terrasse-apercu-document * {
            color: #000 !important;
            box-shadow: none !important;
          }
          .terrasse-print-controls { display: none !important; }
          .terrasse-print-overlay {
            position: static !important;
            display: block !important;
            padding: 0 !important;
            background: #fff !important;
            overflow: visible !important;
          }
        }
      `}</style>

      <div
        style={{
          width: "100%",
          maxWidth: formatPapier === "A4" ? 820 : 520,
          margin: "0 auto",
          padding: 16,
          boxSizing: "border-box",
          borderRadius: 12,
          background: "#f3f4f6",
        }}
      >
        <div
          className="terrasse-print-controls"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 10,
            marginBottom: 14,
          }}
        >
          <strong style={{ fontSize: 16 }}>{title}</strong>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
            Format
            <select
              value={formatPapier}
              onChange={(e) => setFormatPapier(e.target.value as "80mm" | "A4")}
              style={{
                border: "1px solid #cbd5e1",
                borderRadius: 8,
                padding: "8px 10px",
                background: "#fff",
              }}
            >
              <option value="80mm">Thermique 80 mm</option>
              <option value="A4">A4</option>
            </select>
          </label>
          <button
            type="button"
            onClick={onClose}
            style={{
              border: 0,
              borderRadius: 8,
              padding: "9px 14px",
              background: "#475569",
              color: "#fff",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Fermer
          </button>
        </div>

        <div
          id="terrasse-apercu-document"
          style={{
            width: formatPapier === "A4" ? "100%" : "72mm",
            maxWidth: formatPapier === "A4" ? 760 : 340,
            margin: "0 auto",
            padding: formatPapier === "A4" ? 24 : 16,
            boxSizing: "border-box",
            background: "#fff",
            color: "#111",
            fontFamily: "Arial, Helvetica, sans-serif",
            fontSize: 12,
            lineHeight: 1.45,
            boxShadow: "0 1px 8px rgba(0,0,0,.12)",
          }}
        >
          {children}
        </div>

        <div
          className="terrasse-print-controls"
          style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 14 }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              border: "1px solid #cbd5e1",
              borderRadius: 8,
              padding: "11px 18px",
              background: "#fff",
              color: "#334155",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Terminer
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            style={{
              border: 0,
              borderRadius: 8,
              padding: "11px 20px",
              background: "#991b1b",
              color: "#fff",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            Imprimer
          </button>
        </div>
      </div>
    </div>
  );
}
