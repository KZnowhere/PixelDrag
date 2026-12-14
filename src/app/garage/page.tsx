import { Suspense } from "react";
import { CatalogGate } from "@/game/presentation/vehicles/CatalogUnavailable";
import { Workshop } from "@/game/presentation/vehicles/Tuning";
export const metadata = { title: "Garage | PixelDrag" };
export default function GaragePage() {
  return (
    <Suspense>
      <CatalogGate section="Garage"><Workshop /></CatalogGate>
    </Suspense>
  );
}
