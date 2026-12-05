// The home page's card grid (design system: Layout), shared by the list and
// its loading skeleton so the page doesn't jump when the cards stream in.
export const presentationGridSx = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
  gap: "20px",
} as const;
