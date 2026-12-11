import { isPrerender } from "@/utils/isPrerender";

export function track(
  category: string,
  action: string,
  name?: string,
  value?: number
): void {
  if (isPrerender() || typeof window === "undefined" || !window._paq) return;

  const command: (string | number | boolean)[] = [
    "trackEvent",
    category,
    action,
  ];
  if (name !== undefined || value !== undefined) command.push(name ?? "");
  if (value !== undefined) command.push(value);
  window._paq.push(command);
}

export function trackGoal(goalId: number): void {
  if (isPrerender() || typeof window === "undefined" || !window._paq) return;

  window._paq.push(["trackGoal", goalId]);
}
