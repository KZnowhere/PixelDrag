"use client";
import { imageUrl } from "../art/assets";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { VehicleConfiguration } from "../../domain/vehicles/definitions";
import { vehicleRegistry } from "../../domain/vehicles/catalog";
import { vehiclePlatforms } from "../../domain/vehicles/platform";
import { workshop } from "../art/workshop";
import { Car } from "../art/Car";
import type { Look } from "../art/car";
import type { EcuMap } from "../../domain/powertrain/induction";
import { dyno, type fitted } from "../../domain/workshop";

export function Bay({
  id,
  look,
  showroom,
  children,
}: {
  id: string;
  look?: Look;
  showroom?: boolean;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    ref.current!.style.backgroundImage =
      "url(" + imageUrl("shop-" + showroom, () => workshop(showroom).toDataURL()) + ")";
  }, [showroom]);
  return (
    <div ref={ref} className="bay">
      <div className="platform">
        <Car id={id} look={look} light={showroom?"showroom":"garage"} />
      </div>
      {children}
    </div>
  );
}
export function Specs({
  config,
  tires = "Street",
  compare,
  applied,
  ecu,
}: {
  config: VehicleConfiguration;
  ecu?: EcuMap;
  applied?: ReturnType<typeof fitted>["powertrain"];
  tires?: string;
  compare?: VehicleConfiguration;
}) {
  const { engine, drive, massKg, transmission } = applied ?? vehicleRegistry.resolveConfiguration(config);
  const { hp, torque } = dyno(engine, ecu);
  const diff = compare ? hp - dyno(vehicleRegistry.resolveConfiguration(compare).engine).hp : 0;
  return (
    <div className="specs">
      <h3>
        {drive.layout} · {engine.name}
      </h3>
      <small>
        {transmission.name} · {tires}
      </small>
      <div className="row">
        <strong>{hp} HP</strong>
        <strong>{torque} Nm</strong>
        <strong>{massKg} kg</strong>
      </div>
      <small>
        {Math.round((hp * 1000) / massKg)} HP/t{" "}
        {compare && " · " + (diff >= 0 ? "+" : "") + diff + " HP vs current"}
        {!compare &&
          " · " + vehiclePlatforms[vehicleRegistry.getVehicle(config.vehicleId).platformId].suspension}
      </small>
    </div>
  );
}
