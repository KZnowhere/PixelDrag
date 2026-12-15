"use client";
import {useSettings, useTranslation} from "../settings/useSettings";
import { useState, type ReactNode } from "react";
import type { VehicleConfiguration } from "../../domain/vehicles/definitions";
import { vehicleRegistry } from "../../domain/vehicles/catalog";
import { vehiclePlatforms } from "../../domain/vehicles/platform";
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
  const [zoom, setZoom]=useState(false);
  const t=useTranslation();
  const {reducedMotion}=useSettings();
  return (
    <div className="bay" data-zoom={zoom} data-motion={!reducedMotion} data-scene={showroom ? "showroom" : "garage"}>
      <div className="platform">
        <Car id={id} look={look} light={showroom?"showroom":"garage"} />
      </div>
      {children}
      <button type="button" className="bay-zoom" aria-label={t("Vehicle zoom")}
        aria-pressed={zoom} onClick={()=>setZoom(z=>!z)}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="10" cy="10" r="7"/><path d="M15 15L22 22 M6 10H14"/>
          {!zoom && <path d="M10 6V14"/>}
        </svg>
      </button>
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
