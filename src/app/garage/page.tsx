import { prototypeVehicle } from "@/game/domain/vehicle";
import { ScreenShell } from "@/game/presentation/navigation/ScreenShell";
export const metadata = { title: "Garage | PixelDrag" };
export default function GaragePage() {
  const vehicle = prototypeVehicle;
  return (
    <ScreenShell title="Garage" description="Read-only prototype vehicle data.">
      <section className="screen-panel" aria-label="Prototype vehicle">
        <h2>Prototype RWD</h2>
        <dl className="vehicle-data">
          <dt>Drivetrain</dt><dd>{vehicle.drivetrain}</dd>
          <dt>Mass</dt><dd>{vehicle.massKg} kg</dd>
          <dt>Length</dt><dd>{vehicle.lengthM} m</dd>
          <dt>Wheelbase</dt><dd>{vehicle.wheelbaseM} m</dd>
        </dl>
        <p className="muted">Inventory, ownership and customization are not available yet.</p>
      </section>
    </ScreenShell>
  );
}
