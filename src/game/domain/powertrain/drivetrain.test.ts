import { expect, it } from "vitest";
import { vehicleRegistry } from "../vehicles/catalog";
import { axleGripLimitNm, splitAxleTorque, stockDrive } from "./drivetrain";

const chassis = vehicleRegistry.getVehicle("kairo-d300-ec-2026");
it.each(["FWD", "RWD", "AWD"] as const)("allocates signed torque only to %s driven axles", layout => {
  const drive = stockDrive(chassis, layout);
  for (const torque of [-1000, 0, 1000]) {
    const { frontNm, rearNm } = splitAxleTorque(drive, torque);
    expect(frontNm + rearNm).toBeCloseTo(torque * drive.efficiency);
    expect(frontNm).toBeCloseTo(torque * drive.efficiency * drive.frontFraction);
    expect(rearNm).toBeCloseTo(torque * drive.efficiency * (1-drive.frontFraction));
  }
});
it("couples a spinning AWD axle and respects axle capacity", () => {
  const drive = { ...stockDrive(chassis, "AWD"), centerDiff: "limited-slip" as const };
  const torque = splitAxleTorque(drive, 800, 100, 30);
  expect(torque.rearNm).toBeGreaterThan(torque.frontNm);
  expect(splitAxleTorque(drive, 1e8).rearNm).toBe(drive.axleLimitNm);
  expect(() => splitAxleTorque({ ...drive, frontFraction: 1 }, 200)).toThrow();
});
it("differentials have distinct limits on a split-grip surface", () => {
  expect(axleGripLimitNm("open", 50, 250)).toBe(100);
  expect(axleGripLimitNm("limited-slip", 50, 250)).toBe(200);
  expect(axleGripLimitNm("locked", 50, 250)).toBe(300);
});
