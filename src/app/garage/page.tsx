import { Suspense } from "react";
import { Workshop } from "@/game/presentation/vehicles/Tuning";
export const metadata = { title: "Garage | PixelDrag" };
export default function GaragePage() {
  return (
    <Suspense>
      <Workshop />
    </Suspense>
  );
}
