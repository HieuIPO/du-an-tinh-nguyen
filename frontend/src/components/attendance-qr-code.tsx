import { useMemo } from "react";
import { buildQrSvgPath, generateQrMatrix } from "@/lib/attendance-qr";
import styles from "./attendance.module.css";

export function AttendanceQrCode({ value, label }: { value: string; label: string }) {
  const rendered = useMemo(() => {
    try {
      const matrix = generateQrMatrix(value);
      return {
        size: matrix.size,
        path: buildQrSvgPath(matrix),
        error: "",
      };
    } catch {
      return { size: 0, path: "", error: "Không thể dựng hình mã QR." };
    }
  }, [value]);

  if (rendered.error) {
    return <p className="notice" role="alert">{rendered.error}</p>;
  }

  const viewSize = rendered.size + 8;
  return (
    <div className={styles.qrSvgWrap}>
      <svg
        role="img"
        aria-label={label}
        viewBox={`-4 -4 ${viewSize} ${viewSize}`}
        width={216}
        height={216}
        shapeRendering="crispEdges"
      >
        <rect x={-4} y={-4} width={viewSize} height={viewSize} fill="#ffffff" />
        <path d={rendered.path} fill="#142c3a" />
      </svg>
    </div>
  );
}
