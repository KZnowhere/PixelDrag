import { Suspense } from "react";
import { Strip } from "@/game/presentation/racing/Strip";
export const metadata = { title: "Race | PixelDrag" };
export default function PlayPage() {
  return (
    <Suspense>
      <Strip />
    </Suspense>
  );
}
