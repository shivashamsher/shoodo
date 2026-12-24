import { ImageResponse } from "next/og";
import { logoSvg } from "@/components/ui/logo-art";
import { PITCH, TAGLINE } from "@/features/landing/site";

export const alt = "SHOODO. Do what you should do. A progress bar crossing its 75% line.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The brand typeface as TTF. If Google Fonts can't be reached, the built-in font is used instead. */
async function brandFont(weight: number) {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Fredoka:wght@${weight}`)).text();
    const url = css.match(/src: url\((.+?)\) format\('(?:truetype|opentype)'\)/)?.[1];
    const file = url && (await fetch(url));
    return file && file.ok ? await file.arrayBuffer() : null;
  } catch { return null; }
}

// The landing page's hero in one frame: work left of the line, the streak beyond it.
export default async function Image() {
  const [bold, medium] = await Promise.all([brandFont(600), brandFont(500)]);
  const fonts = [
    ...(bold ? [{ name: "Fredoka", data: bold, weight: 600 as const }] : []),
    ...(medium ? [{ name: "Fredoka", data: medium, weight: 500 as const }] : []),
  ];
  const ember = "#fe7203"; const ink = "#3d1d0b"; const logo = `data:image/svg+xml;base64,${Buffer.from(logoSvg()).toString("base64")}`;
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#fef9f4", color: ink, fontFamily: "Fredoka", fontWeight: 500 }}>
      <div style={{ display: "flex", flexDirection: "column", padding: "58px 64px 0" }}>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- drawn into an image, not a page */}
        <img src={logo} width={410} height={126} />
        <div style={{ display: "flex", marginTop: 22, fontSize: 104, fontWeight: 600, letterSpacing: -2, lineHeight: 1 }}>{TAGLINE}</div>
      </div>
      <div style={{ display: "flex", marginTop: "auto", height: 24, width: "100%", background: "#f3e7db" }}><div style={{ width: "80%", height: 24, background: ember }} /></div>
      <div style={{ display: "flex", height: 220 }}>
        <div style={{ display: "flex", width: "75%", alignItems: "center", paddingLeft: 64, fontSize: 32, color: "#76574a" }}>{PITCH}</div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", width: "25%", paddingLeft: 32, background: "#ffe9d6", borderLeft: `4px solid ${ember}` }}>
          <div style={{ display: "flex", fontSize: 124, fontWeight: 600, letterSpacing: -3, lineHeight: 0.9, color: ink }}>13</div>
          <div style={{ display: "flex", marginTop: 12, fontSize: 28 }}>day streak</div>
        </div>
      </div>
    </div>,
    { ...size, ...(fonts.length > 0 && { fonts }) },
  );
}
