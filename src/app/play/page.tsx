import { Suspense } from "react";
import { CatalogGate } from "@/game/presentation/vehicles/CatalogUnavailable";
import { Strip } from "@/game/presentation/racing/Strip";
export const metadata = { title: "Race | PixelDrag" };
export default function PlayPage() {
  return (
    <Suspense>
      <CatalogGate section="Race"><Strip /></CatalogGate>
    </Suspense>
  );
}
