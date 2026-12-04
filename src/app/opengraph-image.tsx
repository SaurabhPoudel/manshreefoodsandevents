import { ImageResponse } from "next/og";
import { getSettings } from "@/lib/data";

export const alt = "Restaurant and catering"; // overwritten per tenant by the title in layout metadata
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const s = await getSettings();
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: "linear-gradient(135deg, #5c1515 0%, #7a1f1f 60%, #94402a 100%)",
          color: "#fbf5ea",
        }}
      >
        <div style={{ fontSize: 28, letterSpacing: 6, textTransform: "uppercase", color: "#e0b56a" }}>{s.home.heroEyebrow}</div>
        <div style={{ fontSize: 84, fontWeight: 700, marginTop: 20, lineHeight: 1.05 }}>{s.brand.name}</div>
        <div style={{ fontSize: 40, marginTop: 24, color: "#f3e3c4" }}>{s.brand.tagline}</div>
        <div style={{ fontSize: 28, marginTop: 48, color: "#e0b56a" }}>{`Order online · Pre-orders · Catering in ${s.contact.city}`}</div>
      </div>
    ),
    size,
  );
}
