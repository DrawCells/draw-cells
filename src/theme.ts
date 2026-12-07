"use client";

import { createTheme } from "@mui/material/styles";
import { color, font, radius, shadow } from "./ui/tokens";

// MUI themed with the Scillustrate design system (src/ui/tokens.ts). Green
// carries the brand; everything else is a quiet green-grey neutral.

const px = (value: string) => parseInt(value, 10);

const theme = createTheme({
  palette: {
    primary: {
      main: color.brand,
      dark: color["brand-ink"],
      contrastText: color.surface,
    },
    // The bright call to action on dark green (Share, Generate). Never on white.
    secondary: {
      main: color.mint,
      contrastText: color["mint-ink"],
    },
    error: { main: color.danger },
    success: { main: color.accent, contrastText: color.surface },
    text: {
      primary: color.ink,
      secondary: color["ink-3"],
      disabled: color.faint,
    },
    divider: color.line,
    background: {
      default: color.page,
      paper: color.surface,
    },
    action: {
      hover: color.hover,
      selected: color.tint,
    },
  },
  shape: {
    borderRadius: px(radius["radius-md"]),
  },
  typography: {
    fontFamily: font["font-sans"],
    fontWeightRegular: 500,
    // Display
    h4: { fontFamily: font["font-display"], fontSize: 32, lineHeight: "38px", fontWeight: 700, letterSpacing: "-0.01em" },
    h5: { fontFamily: font["font-display"], fontSize: 22, lineHeight: "28px", fontWeight: 700 },
    h6: { fontFamily: font["font-display"], fontSize: 18, lineHeight: "24px", fontWeight: 700 },
    // Interface
    subtitle1: { fontSize: 15, lineHeight: "20px", fontWeight: 600 },
    subtitle2: { fontSize: 13, lineHeight: "19px", fontWeight: 600 },
    body1: { fontSize: 14, lineHeight: "21px", fontWeight: 500 },
    body2: { fontSize: 13, lineHeight: "19px", fontWeight: 500 },
    caption: { fontSize: 12, lineHeight: "16px", fontWeight: 500 },
    overline: { fontSize: 11, lineHeight: "14px", fontWeight: 600, letterSpacing: "0.06em", color: color.muted },
    button: { fontSize: 14, fontWeight: 600, textTransform: "none" },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: radius["radius-md"],
          whiteSpace: "nowrap",
          variants: [
            { props: { size: "medium" }, style: { height: 40, padding: "0 16px" } },
            { props: { size: "small" }, style: { height: 32, padding: "0 12px", fontSize: 12 } },
            {
              props: { variant: "outlined", color: "primary" },
              style: {
                backgroundColor: color.surface,
                borderColor: color["canvas-dot"],
                "&:hover": { borderColor: color["line-accent"], backgroundColor: color["tint-soft"] },
              },
            },
          ],
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        // Colours stay per use: the same default IconButton sits on white
        // panels and on the brand-green bar.
        root: { borderRadius: radius["radius-md"] },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { borderRadius: radius["radius-full"], fontSize: 12, fontWeight: 500 },
        outlined: { borderColor: color.line, color: color["ink-3"], "&:hover": { borderColor: color["line-accent"] } },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: radius["radius-sm"],
          backgroundColor: color.surface,
          "& .MuiOutlinedInput-notchedOutline": { borderColor: color.line },
          "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: color["canvas-dot"] },
          "&.Mui-focused": { boxShadow: `0 0 0 3px ${color["focus-halo"]}` },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: color.accent, borderWidth: 1 },
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: { color: color.muted, "&.Mui-focused": { color: color.accent } },
      },
    },
    MuiSwitch: {
      styleOverrides: {
        switchBase: {
          "&.Mui-checked": { color: color.surface },
          "&.Mui-checked + .MuiSwitch-track": { backgroundColor: color.accent, opacity: 1 },
        },
        track: { backgroundColor: "#CFD7D3", opacity: 1 },
      },
    },
    MuiCheckbox: {
      styleOverrides: {
        root: { "&.Mui-checked": { color: color.accent } },
      },
    },
    MuiTabs: {
      styleOverrides: {
        indicator: { backgroundColor: color.accent },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          textTransform: "none",
          fontSize: 13,
          fontWeight: 500,
          color: color.muted,
          "&.Mui-selected": { color: color.ink, fontWeight: 600 },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: "none" },
      },
    },
    MuiPopover: {
      styleOverrides: {
        paper: { borderRadius: radius["radius-lg"], boxShadow: shadow["shadow-menu"] },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: { borderRadius: radius["radius-lg"], boxShadow: shadow["shadow-menu"] },
        list: { padding: 6 },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          fontSize: 13,
          lineHeight: "19px",
          borderRadius: 6,
          minHeight: 34,
          "&:hover": { backgroundColor: color.hover },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: { borderRadius: radius["radius-xl"], boxShadow: shadow["shadow-menu"] },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: { fontFamily: font["font-display"], fontSize: 18, lineHeight: "24px", fontWeight: 700 },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: color.ink,
          fontSize: 12,
          lineHeight: "16px",
          fontWeight: 500,
          borderRadius: radius["radius-sm"],
          padding: "6px 8px",
        },
        arrow: { color: color.ink },
      },
    },
    MuiSnackbarContent: {
      styleOverrides: {
        root: {
          backgroundColor: color.ink,
          color: color.surface,
          borderRadius: radius["radius-lg"],
          boxShadow: shadow["shadow-toast"],
          fontSize: 13,
        },
        action: { "& .MuiButton-root": { color: color.mint } },
      },
    },
    MuiAppBar: {
      defaultProps: { elevation: 0, color: "primary" },
    },
  },
});

export default theme;
