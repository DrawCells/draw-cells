// The fonts a text box can use. Inter and Nunito are the app's own web fonts
// (the Text tab's styles use them); the rest are system fonts.
export const TEXT_FONTS = ["Inter", "Nunito", "Arial", "Times New Roman", "Courier New", "Georgia", "Verdana"];

// next/font loads Inter and Nunito under generated family names, which it
// puts in these CSS variables on <html>.
const WEB_FONT_VARS: Record<string, string> = {
  Inter: "--font-inter",
  Nunito: "--font-nunito",
};

const resolved: Record<string, string> = {};

// The family to hand Konva (a canvas font string) for a text box's font:
// the web font's loaded family for Inter and Nunito, the name itself for the
// others.
export function canvasFontFamily(name: string | undefined): string {
  const family = name || "Arial";
  const cssVar = WEB_FONT_VARS[family];
  if (!cssVar || typeof document === "undefined") return family;
  if (!resolved[family]) {
    const value = getComputedStyle(document.documentElement).getPropertyValue(cssVar).trim();
    // Not cached until it resolves, so a call before the styles land retries.
    if (!value) return family;
    resolved[family] = `${value}, ${family}, sans-serif`;
  }
  return resolved[family];
}
