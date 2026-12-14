/** Stable destinations. No router or rendering dependencies. */
export const destinations = [
  { id: "home", href: "/", label: "Main Menu", description: "Return to the main menu." },
  { id: "play", href: "/play", label: "Play", description: "Set up a drag race." },
  { id: "garage", href: "/garage", label: "Garage", description: "Inspect cars, manage your build and enter events." },
  { id: "shop", href: "/shop", label: "Shop", description: "Browse vehicles, parts and inventory." },
  { id: "profile", href: "/profile", label: "Profile", description: "Create or view your local player profile." },
  { id: "settings", href: "/settings", label: "Settings", description: "Adjust display, audio, controls and saves." },
] as const;
export const garageLinks = [
  ["Dealership","/shop?tab=cars"], ["Performance parts","/shop?tab=parts"], ["Cosmetic shop","/shop?tab=cosmetics"],
  ["Inventory","/shop?tab=inventory"], ["Dyno","/garage?tab=tune"],
  ["Test run","/play?mode=practice"], ["Quick race","/play?mode=quick"],
  ["Career","/garage?tab=events&section=rivals"], ["Events","/garage?tab=events"]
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
