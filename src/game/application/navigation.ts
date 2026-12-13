/** Stable destinations. No router or rendering dependencies. */
export const destinations = [
  { id: "home", href: "/", label: "Main Menu", description: "Return to the main menu." },
  { id: "play", href: "/play", label: "Play", description: "Open the functional track preview." },
  { id: "garage", href: "/garage", label: "Garage", description: "View the prototype vehicle." },
  { id: "shop", href: "/shop", label: "Shop", description: "Open the future parts and vehicle shop." },
  { id: "profile", href: "/profile", label: "Profile", description: "Create or view your local player profile." },
  { id: "settings", href: "/settings", label: "Settings", description: "Open the future settings screen." },
] as const;
export type Destination = typeof destinations[number];
export type ScreenId = Destination["id"];

export function resolveScreen(pathname: string): Destination | undefined {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  return destinations.find(destination => destination.href === normalized);
}

/** Simulation is restricted to the Play screen; navigation never resets the session. */
export function applyScreenPolicy(pathname: string, runtime: { pause(): void }): void {
  if (resolveScreen(pathname)?.id !== "play") runtime.pause();
}
