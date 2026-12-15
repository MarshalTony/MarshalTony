/** Which "Add to home screen" help a phone needs (pure, tested). */
export type InstallKind = "none" | "prompt" | "ios" | "android";

export function installKind(o: { ua: string; standalone: boolean; hasPrompt: boolean; touch: boolean }): InstallKind {
  if (o.standalone) return "none"; // already opened from the home screen
  const ios = /iPhone|iPad|iPod/i.test(o.ua) || (/Macintosh/i.test(o.ua) && o.touch); // iPadOS says "Macintosh"
  if (ios) return "ios";
  if (o.hasPrompt) return "prompt";
  if (/Android/i.test(o.ua)) return "android";
  return "none"; // computers: not offered
}

/** "Not now" hides the dashboard/portal card for this many days. */
export const INSTALL_SNOOZE_DAYS = 30;
export function snoozed(at: number | null, now: number) {
  return at != null && now - at < INSTALL_SNOOZE_DAYS * 86_400_000;
}
