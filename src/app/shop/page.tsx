import { ScreenShell } from "@/game/presentation/navigation/ScreenShell";
export const metadata = { title: "Shop | PixelDrag" };
export default function ShopPage() {
  return (
    <ScreenShell title="Shop" description="Future vehicle and parts shop.">
      <section className="screen-panel"><h2>Shop unavailable</h2><p>Purchases, currency and stock will be implemented in the Economy phase.</p></section>
    </ScreenShell>
  );
}
