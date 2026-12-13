import { ScreenShell } from "@/game/presentation/navigation/ScreenShell";
import { VehicleCatalogPanel } from "@/game/presentation/vehicles/VehicleCatalogPanel";
export const metadata = { title: "Garage | PixelDrag" };
export default function GaragePage() {
  return <ScreenShell title="Garage" description="Read-only prototype vehicle data."><VehicleCatalogPanel /></ScreenShell>;
}
