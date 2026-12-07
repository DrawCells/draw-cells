import "../styles/globals.css";

import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";
import type { Metadata } from "next";
import React from "react";
import App from "../src/App";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../src/theme";
import { tokensCss } from "../src/ui/tokens";
import { Inter, Nunito } from "next/font/google";

// Inter for interface text, Nunito for headings (see src/ui/tokens.ts).
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-nunito",
});

export const metadata: Metadata = {
  title: "Scillustrate",
  description: "Build animated biology presentations.",
};

export default function RootLayout({
  // Layouts must accept a children prop.
  // This will be populated with nested layouts or pages
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${nunito.variable}`}>
      <head>
        {/* Design tokens as CSS custom properties: var(--brand), var(--space-4)… */}
        <style dangerouslySetInnerHTML={{ __html: tokensCss() }} />
      </head>
      <body>
        <AppRouterCacheProvider>
          <ThemeProvider theme={theme}>
            <App>{children}</App>
          </ThemeProvider>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
