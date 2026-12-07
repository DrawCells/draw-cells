// Scillustrate design tokens, mirrored from the design system's tokens.json.
// Each one is also a CSS custom property named after it (`var(--brand)`,
// `var(--space-4)`, `var(--radius-lg)`), written once into the document head
// by `tokensCss()`. Use the CSS variable in sx/styles, and these values where
// a real colour is needed (MUI palette maths, Konva).

export const color = {
  brand: "#1C3A2D",
  "brand-ink": "#1C5A40",
  accent: "#2E7D5B",
  mint: "#7DD3A6",
  "mint-ink": "#102A1F",
  tint: "#E3F1E9",
  "tint-soft": "#F4FAF6",
  "focus-halo": "#D3EBDD",
  "line-accent": "#B9D7C6",
  surface: "#FFFFFF",
  page: "#F4F6F5",
  canvas: "#EEF1EF",
  "canvas-dot": "#D5DCD8",
  fill: "#F5F7F6",
  hover: "#F3F6F4",
  hairline: "#EDF0EE",
  line: "#E2E7E4",
  ink: "#17221D",
  "ink-2": "#2B3631",
  "ink-3": "#3E4A45",
  muted: "#5B6762",
  faint: "#7A8680",
  "on-brand-muted": "#CFE3D8",
  danger: "#B42318",
} as const;

export const space = {
  "space-1": "4px",
  "space-2": "8px",
  "space-3": "12px",
  "space-4": "16px",
  "space-5": "20px",
  "space-6": "24px",
  "space-8": "32px",
  "space-12": "48px",
} as const;

export const radius = {
  "radius-xs": "4px",
  "radius-sm": "7px",
  "radius-md": "8px",
  "radius-lg": "10px",
  "radius-xl": "14px",
  "radius-2xl": "16px",
  "radius-full": "999px",
} as const;

export const shadow = {
  "shadow-float": "0 4px 16px rgba(23,34,29,0.08)",
  "shadow-slide": "0 1px 2px rgba(23,34,29,0.06), 0 12px 32px rgba(23,34,29,0.10)",
  "shadow-card-hover": "0 10px 28px rgba(23,34,29,0.10)",
  "shadow-menu": "0 14px 36px rgba(23,34,29,0.18)",
  "shadow-toast": "0 12px 28px rgba(23,34,29,0.30)",
} as const;

// Inter for interface text, Nunito for page titles and headings (the designs
// use Nunito where the design system names Space Grotesk). next/font sets
// --font-inter and --font-nunito on <html>.
export const font = {
  "font-sans": 'var(--font-inter), Inter, system-ui, -apple-system, "Segoe UI", sans-serif',
  "font-display": 'var(--font-nunito), Nunito, var(--font-inter), system-ui, sans-serif',
  "font-mono": 'ui-monospace, "SF Mono", Menlo, monospace',
} as const;

// Full pages (home) are fluid up to this width, with space-6 (24px) gutters.
export const PAGE_MAX_WIDTH = 1344;

export type ColorToken = keyof typeof color;

/** `var(--name)` for any token above. */
export function cssVar(
  name: ColorToken | keyof typeof space | keyof typeof radius | keyof typeof shadow | keyof typeof font,
): string {
  return `var(--${name})`;
}

/** The `:root { … }` block declaring every token as a custom property. */
export function tokensCss(): string {
  const all: Record<string, string> = { ...color, ...space, ...radius, ...shadow, ...font };
  const lines = Object.entries(all).map(([name, value]) => `  --${name}: ${value};`);
  return `:root {\n${lines.join("\n")}\n}\n`;
}
