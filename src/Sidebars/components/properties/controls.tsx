"use client";

import { Box, ButtonBase, Slider, Tooltip } from "@mui/material";
import React, { ReactNode, useEffect, useRef, useState } from "react";
import Icon from "../../../ui/Icon";
import { cssVar } from "../../../ui/tokens";

// The right panel's building blocks, after the editor design: sections with a
// small uppercase heading, a segmented control, compact bordered fields, and
// option tiles for picking one of a few visual choices.

const SELECTED_SHADOW = "0 1px 3px rgba(23,34,29,.12)";

export function Section({
  title,
  aside,
  children,
}: {
  title?: string;
  // Shown at the heading's right: a hint, or a small action.
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Box
      component="section"
      sx={{
        p: 2,
        borderBottom: `1px solid ${cssVar("hairline")}`,
        display: "flex",
        flexDirection: "column",
        gap: "10px",
      }}
    >
      {(title || aside) && (
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", minHeight: 20 }}>
          {title && <SectionTitle>{title}</SectionTitle>}
          {aside}
        </Box>
      )}
      {children}
    </Box>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <Box
      component="h3"
      sx={{
        m: 0,
        font: `600 11px ${cssVar("font-sans")}`,
        letterSpacing: "0.06em",
        textTransform: "uppercase",
        color: cssVar("muted"),
      }}
    >
      {children}
    </Box>
  );
}

export function Hint({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "danger" }) {
  return (
    <Box
      component="p"
      sx={{ m: 0, font: `500 11px/1.45 ${cssVar("font-sans")}`, color: cssVar(tone === "danger" ? "danger" : "muted") }}
    >
      {children}
    </Box>
  );
}

// A label beside a control, in a fixed-width column so rows line up.
export function Row({ label, labelWidth = 76, children }: { label: string; labelWidth?: number; children: ReactNode }) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: "10px", minHeight: 32 }}>
      <Box component="span" sx={{ width: labelWidth, flexShrink: 0, font: `500 12px ${cssVar("font-sans")}`, color: cssVar("ink-3") }}>
        {label}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: "10px" }}>{children}</Box>
    </Box>
  );
}

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
}

// A row of mutually exclusive buttons on a grey track. As a tablist it switches
// panels; as a radiogroup it picks a value.
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  role = "radiogroup",
  iconOnly = false,
}: {
  value: T;
  options: SegmentOption<T>[];
  onChange: (value: T) => void;
  ariaLabel: string;
  role?: "tablist" | "radiogroup";
  // Shows each option's icon by itself, with its label as a tooltip.
  iconOnly?: boolean;
}) {
  const itemRole = role === "tablist" ? "tab" : "radio";
  return (
    <Box
      role={role}
      aria-label={ariaLabel}
      sx={{ display: "flex", flex: 1, p: "3px", gap: "2px", bgcolor: cssVar("hairline"), borderRadius: cssVar("radius-md") }}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <ButtonBase
            key={o.value}
            role={itemRole}
            aria-selected={role === "tablist" ? selected : undefined}
            aria-checked={role === "radiogroup" ? selected : undefined}
            aria-label={iconOnly ? o.label : undefined}
            title={iconOnly ? o.label : undefined}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            sx={{
              flex: 1,
              gap: "6px",
              py: "6px",
              px: 0.5,
              borderRadius: "6px",
              font: `${selected ? 600 : 500} 12px ${cssVar("font-sans")}`,
              color: selected ? cssVar(iconOnly ? "brand-ink" : "ink") : cssVar("muted"),
              bgcolor: selected ? cssVar("surface") : "transparent",
              boxShadow: selected ? SELECTED_SHADOW : "none",
              "&:hover": selected ? undefined : { color: cssVar("ink") },
              "&.Mui-disabled": { opacity: 0.5 },
              "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 1 },
            }}
          >
            {o.icon}
            {!iconOnly && o.label}
          </ButtonBase>
        );
      })}
    </Box>
  );
}

// A selectable card holding a small preview over a label. Used in a grid
// wrapped in a role="radiogroup".
export function OptionTile({
  selected,
  onClick,
  label,
  children,
  showCheck = false,
  disabled,
}: {
  selected: boolean;
  onClick: () => void;
  label: string;
  children?: ReactNode;
  // A check badge in the corner, for tiles whose previews look alike.
  showCheck?: boolean;
  disabled?: boolean;
}) {
  return (
    <ButtonBase
      role="radio"
      aria-checked={selected}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      sx={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "4px",
        minWidth: 0,
        p: "8px 4px 6px",
        borderRadius: cssVar("radius-lg"),
        boxSizing: "border-box",
        font: `${selected ? 600 : 500} 12px ${cssVar("font-sans")}`,
        color: selected ? cssVar("brand-ink") : cssVar("ink-3"),
        bgcolor: selected ? cssVar("tint-soft") : cssVar("surface"),
        // The 1px border plus a 1px inset ring keeps a selected tile the same size.
        border: `1px solid ${selected ? cssVar("accent") : cssVar("line")}`,
        boxShadow: selected ? `inset 0 0 0 1px ${cssVar("accent")}` : "none",
        "&:hover": selected ? undefined : { borderColor: cssVar("line-accent") },
        "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 1 },
      }}
    >
      {showCheck && selected && (
        <Box
          component="span"
          sx={{
            position: "absolute",
            top: 5,
            right: 5,
            width: 16,
            height: 16,
            borderRadius: "50%",
            bgcolor: cssVar("accent"),
            color: cssVar("surface"),
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="check" size={10} strokeWidth={3.5} />
        </Box>
      )}
      {children}
      <Box component="span" sx={{ maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {label}
      </Box>
    </ButtonBase>
  );
}

const fieldFrame = {
  display: "flex",
  alignItems: "center",
  gap: "6px",
  minHeight: 32,
  px: 1,
  border: `1px solid ${cssVar("line")}`,
  borderRadius: cssVar("radius-sm"),
  bgcolor: cssVar("surface"),
  boxSizing: "border-box",
  font: `500 12px ${cssVar("font-sans")}`,
  color: cssVar("ink"),
  "&:focus-within": { borderColor: cssVar("accent"), boxShadow: `0 0 0 3px ${cssVar("focus-halo")}` },
} as const;

const inputReset = {
  flex: 1,
  minWidth: 0,
  width: "100%",
  border: 0,
  outline: 0,
  p: 0,
  bgcolor: "transparent",
  font: `500 12px ${cssVar("font-sans")}`,
  color: cssVar("ink"),
} as const;

// A text or number field that commits on Enter or blur, not per keystroke, so
// one edit is one undo step (and, for the canvas size, one save). Escape puts
// the stored value back. It follows the stored value when that changes
// underneath (another selection, an undo, a canvas drag).
export function Field({
  value,
  onCommit,
  prefix,
  suffix,
  ariaLabel,
  type = "text",
  placeholder,
  multiline = false,
  invalid,
  min,
  max,
  step,
  readOnly,
  title,
}: {
  value: string | number;
  onCommit?: (value: string) => void;
  // A short label ("X") or an icon inside the field, before the value.
  prefix?: ReactNode;
  suffix?: ReactNode;
  ariaLabel: string;
  type?: "text" | "number";
  placeholder?: string;
  multiline?: boolean;
  // Marks the draft as unacceptable; it isn't committed and snaps back on blur.
  invalid?: (draft: string) => boolean;
  min?: number;
  max?: number;
  step?: number;
  readOnly?: boolean;
  title?: string;
}) {
  const stored = String(value ?? "");
  const [draft, setDraft] = useState(stored);
  useEffect(() => setDraft(stored), [stored]);

  const bad = invalid?.(draft) ?? false;
  const commit = () => {
    if (bad) {
      setDraft(stored);
      return;
    }
    if (draft !== stored) onCommit?.(draft);
  };

  const shared = {
    value: draft,
    "aria-label": ariaLabel,
    "aria-invalid": bad || undefined,
    placeholder,
    readOnly,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft(e.target.value),
    onBlur: commit,
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      // Shift+Enter makes a new line in a multi-line field.
      if (e.key === "Enter" && !(multiline && e.shiftKey)) {
        e.preventDefault();
        (e.target as HTMLElement).blur();
      }
      if (e.key === "Escape") {
        setDraft(stored);
        // Blur after the reset lands, so commit sees the stored value.
        const target = e.target as HTMLElement;
        requestAnimationFrame(() => target.blur());
      }
    },
  };

  return (
    <Box
      component="label"
      title={title}
      sx={{
        ...fieldFrame,
        ...(multiline ? { alignItems: "flex-start", py: "7px" } : {}),
        ...(bad ? { borderColor: cssVar("danger"), "&:focus-within": { borderColor: cssVar("danger") } } : {}),
      }}
    >
      {prefix != null && (
        <Box component="span" sx={{ color: cssVar("muted"), display: "inline-flex", flexShrink: 0 }}>
          {prefix}
        </Box>
      )}
      {multiline ? (
        <Box component="textarea" rows={3} {...shared} sx={{ ...inputReset, resize: "vertical", lineHeight: 1.45 }} />
      ) : (
        <Box component="input" type={type} min={min} max={max} step={step} {...shared} sx={inputReset} />
      )}
      {suffix != null && (
        <Box component="span" sx={{ color: cssVar("muted"), flexShrink: 0 }}>
          {suffix}
        </Box>
      )}
    </Box>
  );
}

// A native select dressed as a field.
export function SelectField<T extends string | number>({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: T;
  options: { value: T; label: string; disabled?: boolean }[];
  onChange: (value: T) => void;
  ariaLabel: string;
}) {
  return (
    <Box component="label" sx={{ ...fieldFrame, position: "relative", pr: 3, flex: 1 }}>
      <Box
        component="select"
        aria-label={ariaLabel}
        value={String(value)}
        onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
          const picked = options.find((o) => String(o.value) === e.target.value);
          if (picked) onChange(picked.value);
        }}
        sx={{ ...inputReset, appearance: "none", cursor: "pointer" }}
      >
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </Box>
      <Box component="span" sx={{ position: "absolute", right: 8, color: cssVar("muted"), display: "inline-flex", pointerEvents: "none" }}>
        <Icon name="chevron-down" size={14} />
      </Box>
    </Box>
  );
}

// A colour picker as a field: the swatch opens the native picker, and the hex
// value sits beside it.
export function ColorField({ value, onChange, ariaLabel }: { value: string; onChange: (hex: string) => void; ariaLabel: string }) {
  return (
    <Box component="label" sx={{ ...fieldFrame, flex: 1, cursor: "pointer" }}>
      <Box
        component="input"
        type="color"
        aria-label={ariaLabel}
        value={value}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
        sx={{
          width: 20,
          height: 20,
          p: 0,
          border: 0,
          bgcolor: "transparent",
          cursor: "pointer",
          "&::-webkit-color-swatch-wrapper": { p: 0 },
          "&::-webkit-color-swatch": { border: `1px solid ${cssVar("line")}`, borderRadius: "50%" },
          "&::-moz-color-swatch": { border: `1px solid ${cssVar("line")}`, borderRadius: "50%" },
        }}
      />
      <Box component="span" sx={{ fontFamily: cssVar("font-mono"), color: cssVar("ink-2"), textTransform: "uppercase" }}>
        {value}
      </Box>
    </Box>
  );
}

// A small bordered icon button, for one-off actions beside a section's fields.
export function ToolButton({
  label,
  onClick,
  children,
  pressed,
  bordered = true,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  // Set for toggles: tints the button while on.
  pressed?: boolean;
  bordered?: boolean;
}) {
  return (
    <Tooltip title={label} placement="bottom">
      <ButtonBase
        aria-label={label}
        aria-pressed={pressed}
        onClick={onClick}
        sx={{
          width: bordered ? 32 : 28,
          height: bordered ? 32 : 28,
          borderRadius: cssVar("radius-sm"),
          border: bordered ? `1px solid ${cssVar("line")}` : 0,
          color: pressed ? cssVar("brand-ink") : cssVar("ink-3"),
          bgcolor: pressed ? cssVar("tint") : "transparent",
          "&:hover": { bgcolor: pressed ? cssVar("tint") : cssVar("hover"), color: pressed ? cssVar("brand-ink") : cssVar("ink") },
          "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 1 },
        }}
      >
        {children}
      </ButtonBase>
    </Tooltip>
  );
}

// A labelled slider that previews while dragging and commits once on release,
// so a drag is one undo step.
export function SliderRow({
  label,
  ariaLabel,
  value,
  min,
  max,
  step,
  format,
  onCommit,
  labelWidth = 64,
}: {
  label: string;
  ariaLabel: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
  onCommit: (value: number) => void;
  labelWidth?: number;
}) {
  const [draft, setDraft] = useState(value);
  const dragging = useRef(false);
  useEffect(() => {
    if (!dragging.current) setDraft(value);
  }, [value]);

  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: "10px" }}>
      <Box component="span" sx={{ width: labelWidth, flexShrink: 0, font: `500 12px ${cssVar("font-sans")}`, color: cssVar("ink-3") }}>
        {label}
      </Box>
      <Slider
        size="small"
        aria-label={ariaLabel}
        value={draft}
        min={min}
        max={max}
        step={step}
        onChange={(_, v) => {
          dragging.current = true;
          setDraft(v as number);
        }}
        onChangeCommitted={(_, v) => {
          dragging.current = false;
          if (v !== value) onCommit(v as number);
        }}
        sx={{ color: cssVar("accent"), flex: 1 }}
      />
      <Box component="span" sx={{ width: 44, flexShrink: 0, textAlign: "right", font: `500 12px ${cssVar("font-sans")}`, color: cssVar("ink-3") }}>
        {format(draft)}
      </Box>
    </Box>
  );
}

// A number changed a step at a time, with − and + around it.
export function Stepper({
  label,
  value,
  min,
  max,
  format,
  onChange,
}: {
  // What it changes, in lower case: "width".
  label: string;
  value: number;
  min: number;
  max: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}) {
  const step = (by: number, name: string, sign: string) => (
    <ButtonBase
      aria-label={`${name} ${label}`}
      title={name}
      disabled={by < 0 ? value <= min : value >= max}
      onClick={() => onChange(Math.min(max, Math.max(min, value + by)))}
      sx={{
        width: 24,
        height: 26,
        borderRadius: "6px",
        font: `600 15px ${cssVar("font-sans")}`,
        color: cssVar("muted"),
        "&:hover": { bgcolor: cssVar("hover"), color: cssVar("ink") },
        "&.Mui-disabled": { opacity: 0.4 },
        "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 1 },
      }}
    >
      {sign}
    </ButtonBase>
  );
  return (
    <Box
      role="group"
      aria-label={label}
      sx={{ display: "inline-flex", alignItems: "center", p: "2px", border: `1px solid ${cssVar("line")}`, borderRadius: cssVar("radius-md") }}
    >
      {step(-1, "Decrease", "−")}
      <Box component="span" aria-live="polite" sx={{ minWidth: 44, textAlign: "center", font: `600 12px ${cssVar("font-sans")}`, color: cssVar("ink") }}>
        {format(value)}
      </Box>
      {step(1, "Increase", "+")}
    </Box>
  );
}

// The colours offered for text and arrows.
const PALETTE: [string, string][] = [
  ["Ink", "#17221D"],
  ["Grey", "#5B6762"],
  ["Green", "#2E7D5B"],
  ["Blue", "#2F6FB3"],
  ["Red", "#B42318"],
];

// A row of the palette's colours, with a custom colour at the end.
export function PaletteSwatches({ value, onPick }: { value: string; onPick: (hex: string) => void }) {
  const current = value.toUpperCase();
  const custom = PALETTE.some(([, hex]) => hex === current) ? null : current;
  return (
    <Box role="group" aria-label="Colour" sx={{ display: "flex", alignItems: "center", gap: 1 }}>
      {PALETTE.map(([name, hex]) => (
        <Tooltip key={hex} title={name}>
          <ButtonBase
            aria-pressed={hex === current}
            aria-label={name}
            onClick={() => onPick(hex)}
            sx={swatchSx(hex, hex === current)}
          />
        </Tooltip>
      ))}
      <CustomColourSwatch custom={custom} start={current} onPick={onPick} />
    </Box>
  );
}

// A round colour swatch, as in the colour rows.
export const swatchSx = (color: string, selected: boolean) => ({
  width: 24,
  height: 24,
  borderRadius: "50%",
  bgcolor: color,
  border: "2px solid #fff",
  boxShadow: `0 0 0 ${selected ? `2px ${cssVar("accent")}` : "1px #D5DCD8"}`,
  "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 3 },
});

// The last swatch in a row of preset colours: a dashed plus, or the custom
// colour in use (`custom`), selected. It opens the browser's colour picker
// on `start`, and the colour commits when the picker closes, so trying
// colours out is one undo step.
export function CustomColourSwatch({
  custom,
  start,
  onPick,
}: {
  custom: string | null;
  start: string;
  onPick: (hex: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;

  // The native change event fires once, when the picker closes; React's
  // onChange fires on every move.
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const onChange = () => onPickRef.current(input.value.toUpperCase());
    input.addEventListener("change", onChange);
    return () => input.removeEventListener("change", onChange);
  }, []);

  return (
    <>
      <ButtonBase
        aria-pressed={!!custom}
        aria-label={custom ? `Custom colour ${custom}` : "Custom colour"}
        title={custom ?? "Custom colour"}
        onClick={() => {
          const input = inputRef.current;
          if (!input) return;
          input.value = (custom ?? start).toLowerCase();
          input.click();
        }}
        sx={
          custom
            ? swatchSx(custom, true)
            : {
                width: 24,
                height: 24,
                borderRadius: "50%",
                border: "1.5px dashed #B9C4BE",
                bgcolor: "#fff",
                color: cssVar("muted"),
                "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 3 },
              }
        }
      >
        {!custom && <Icon name="plus" size={11} strokeWidth={2.6} />}
      </ButtonBase>
      <input
        ref={inputRef}
        type="color"
        tabIndex={-1}
        aria-hidden
        style={{ position: "absolute", width: 0, height: 0, opacity: 0, pointerEvents: "none" }}
      />
    </>
  );
}
