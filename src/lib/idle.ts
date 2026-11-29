/** Automatic sign-out after inactivity (Settings → Users → Automatic sign-out). */
export const IDLE_CHOICES = [5, 10, 15, 30, 60, 0] as const;
export const DEFAULT_IDLE_MINUTES = 5;
/** The warning shows this many seconds before signing out. */
export const IDLE_WARNING_SECONDS = 60;
/** Extra time the server allows on top of the setting, so a slow connection never signs out someone who was active. */
export const IDLE_SERVER_GRACE_MS = 60_000;

export const isIdleChoice = (m: number) => (IDLE_CHOICES as readonly number[]).includes(m);

export const idleLabel = (m: number) => (m === 0 ? "Never (not recommended)" : m === 60 ? "1 hour" : `${m} minutes`);

/** Seconds left before signing out (≤ 0 = time is up); null when automatic sign-out is off. */
export function secondsLeft(lastActivity: number, now: number, minutes: number): number | null {
  if (!minutes) return null;
  return Math.ceil((lastActivity + minutes * 60_000 - now) / 1000);
}

/** Server side: has this session been unused for longer than allowed? */
export function sessionIdle(lastSeen: Date, now: Date, minutes: number): boolean {
  return minutes > 0 && now.getTime() - lastSeen.getTime() > minutes * 60_000 + IDLE_SERVER_GRACE_MS;
}
