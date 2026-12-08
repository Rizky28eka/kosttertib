import { ImageResponse } from "next/og";
import { SITE } from "@/lib/site";

export const alt = SITE.title;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 96,
        background: SITE.themeColor,
        color: "#f5f2e8",
      }}
    >
      <div style={{ display: "flex", fontSize: 40, color: "#f08a3c" }}>{SITE.name}</div>
      <div style={{ display: "flex", fontSize: 76, marginTop: 24, lineHeight: 1.15 }}>
        Urusan kos rapi, dari kamar sampai tagihan.
      </div>
      <div style={{ display: "flex", fontSize: 30, marginTop: 32, opacity: 0.8 }}>
        kosttertib.hellobolo.id
      </div>
    </div>,
    size,
  );
}
