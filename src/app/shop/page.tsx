import { Suspense } from "react";
import { CatalogGate } from "@/game/presentation/vehicles/CatalogUnavailable";
import { Store } from "@/game/presentation/vehicles/Store";
export const metadata = { title: "Store | PixelDrag" };
export default function ShopPage() {
  return (
    <Suspense>
      <CatalogGate section="Shop"><Store /></CatalogGate>
    </Suspense>
  );
}
