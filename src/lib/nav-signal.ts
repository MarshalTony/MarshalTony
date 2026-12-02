/** Tell the top loading bar (NavProgress) that code is about to change page (router.push / replace). */
export const NAV_START_EVENT = "smis:navigate";

export function signalNavigation(href: string) {
  if (typeof window === "undefined") return;
  const u = new URL(href, window.location.href);
  if (u.pathname + u.search === window.location.pathname + window.location.search) return; // same page: nothing will load
  window.dispatchEvent(new CustomEvent(NAV_START_EVENT, { detail: u.pathname + u.search }));
}
