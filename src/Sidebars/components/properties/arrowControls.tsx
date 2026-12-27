import type { ArrowSprite } from "../../../Frames/reducers/frames";
import {
  ArrowCap,
  ArrowDash,
  arrowDash,
  arrowEndCap,
  ArrowPath,
  arrowPath,
  arrowStartCap,
  arrowStrokeWidth,
  hasCaps,
} from "../../../Sprites/arrow";

// The choices for an arrow's ends, line and path, for the properties bar and
// the properties panel.

// A small drawing of an option, on a 24 × 24 square. The dash only applies to
// the line, `d`.
interface Glyph {
  d: string;
  head?: string;
  dash?: string;
  dot?: boolean;
  flip?: boolean;
  strokeWidth?: number;
}

type Option<T> = Glyph & { value: T; label: string };

const CAPS: Option<ArrowCap>[] = [
  { value: "none", label: "No end", d: "M4 12h16" },
  { value: "arrow", label: "Arrowhead", d: "M4 12h15", head: "M14 7l5 5-5 5" },
  { value: "bar", label: "Bar (inhibition)", d: "M4 12h14", head: "M19 6v12" },
  { value: "dot", label: "Dot", d: "M4 12h11", dot: true },
];

const DASHES: Option<ArrowDash>[] = [
  { value: "solid", label: "Solid", d: "M3 12h18" },
  { value: "dashed", label: "Dashed", d: "M3 12h18", dash: "4 3" },
  { value: "dotted", label: "Dotted", d: "M3 12h18", dash: "0.1 5.9", strokeWidth: 3.5 },
];

const PATHS: Option<ArrowPath>[] = [
  { value: "straight", label: "Straight", d: "M4 18 L20 6" },
  { value: "curved", label: "Curved", d: "M4 18 C8 6 16 6 20 8" },
  { value: "elbow", label: "Elbow", d: "M4 18 H12 V6 H20" },
];

// Paths of their own that only the presets start. Offered while one is in use.
const PRESET_PATHS: Option<ArrowPath>[] = [
  { value: "reversible", label: "Reversible", d: "M4 9h16l-4-4", head: "M20 15H4l4 4" },
  { value: "cycle", label: "Cycle", d: "M17 6a8 8 0 1 1-10 0", head: "M3 6h4v4" },
  { value: "block", label: "Block arrow", d: "M3 9h10V5l8 7-8 7v-4H3z" },
];

const WIDTHS = [1, 2, 3, 4, 5, 6];
// Arrows from before widths could be set may be thicker than those.
const MAX_WIDTH = 6;

// What the controls show for the selection's first arrow and offer for all of
// its arrows. The ends are left out unless every arrow's can be chosen.
export function arrowControls(first: ArrowSprite, arrows: ArrowSprite[]) {
  const width = Math.round(arrowStrokeWidth(first));
  const flipped = CAPS.map((o) => ({ ...o, flip: true }));
  return {
    ends: arrows.every(hasCaps)
      ? [
          { field: "startCap" as const, title: "Start", value: arrowStartCap(first), options: flipped },
          { field: "endCap" as const, title: "End", value: arrowEndCap(first), options: CAPS },
        ]
      : [],
    dash: { value: arrowDash(first), options: DASHES },
    width: { value: width, options: WIDTHS, max: Math.max(MAX_WIDTH, width) },
    path: {
      value: arrowPath(first),
      options: [...PATHS, ...PRESET_PATHS.filter((o) => o.value === arrowPath(first))],
    },
  };
}

export function ArrowGlyph({ glyph }: { glyph: Glyph }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={glyph.strokeWidth ?? 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0, transform: glyph.flip ? "scaleX(-1)" : undefined }}
    >
      <path d={glyph.d} strokeDasharray={glyph.dash} />
      {glyph.head && <path d={glyph.head} />}
      {glyph.dot && <circle cx="18" cy="12" r="3" fill="currentColor" stroke="none" />}
    </svg>
  );
}
