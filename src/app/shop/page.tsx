import { Suspense } from "react";
import { Store } from "@/game/presentation/vehicles/Store";
export const metadata = { title: "Store | PixelDrag" };
export default function ShopPage() {
  return (
    <Suspense>
      <Store />
    </Suspense>
  );
}
