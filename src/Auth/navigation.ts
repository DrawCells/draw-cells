// Navigates with a full page load whenever the signed-in user changes (sign
// in, sign up, sign out, a password reset's recovery session).
//
// A client-side navigation carries the previous user's browser state into the
// new session: with cacheComponents, Next.js keeps up to 3 visited pages alive
// (hidden, React state and DOM intact) and restores them on the next visit, so
// the home page came back with the other account's presentations. The Redux
// store (open presentation, sidebars, AI state) lives in the root layout and
// survives too. A full load starts the new session from nothing.
export function reloadInto(path: string) {
  window.location.assign(path);
}
