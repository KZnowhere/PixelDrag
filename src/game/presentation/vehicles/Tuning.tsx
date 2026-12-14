"use client";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSelectedVehicle } from "./VehicleCatalogPanel";
import { Garage } from "./Garage";
import { useGameRuntime } from "../GameProvider";
import { usePlayerProfile } from "../profile/usePlayerProfile";
import { vehicleRegistry } from "../../domain/vehicles/catalog";
import { active, dyno, fitted, replace } from "../../domain/workshop";
import { ranges, parseTune, calibrate, type Tune } from "../../domain/tuning";
import { Pager, Tabs } from "../ui/Pixel";

export function Workshop() {
  const params = useSearchParams();
  const vehicle = useSelectedVehicle(),
    player = usePlayerProfile();
  return params.get("tab") === "tune" ? <Tuning key={vehicle.id + player?.id} /> : <Garage />;
}
function Tuning() {
  const player = usePlayerProfile(),
    runtime = useGameRuntime(),
    vehicle = useSelectedVehicle();
  const p = player?.progression,
    car = active(p, vehicle.id),
    config = car?.configuration ?? vehicleRegistry.stockConfiguration(vehicle.id);
  const [draft, change] = useState<Tune>(car?.tune ?? {}),
    [index, select] = useState(0),
    [metric, metricSet] = useState<"HP" | "Torque">("HP");
  const [notice, set] = useState("");
  const rules = ranges(config),
    rule = rules[index],
    value = draft[rule.key] ?? rule.base;
  const edit = (n: number) => {
    set("");
    change({ ...draft, [rule.key]: Math.max(rule.min, Math.min(rule.max, Number(n.toFixed(3)))) });
  };
  const original = fitted(vehicle.id, p),
    { engine } = original.powertrain;
  const before = dyno(engine, calibrate(original, car?.tune).ecu),
    after = dyno(engine, calibrate(original, draft).ecu);
  const key = metric === "HP" ? "hp" : "torque",
    max = Math.max(before[key], after[key], 1);
  const points = (data: typeof before) =>
    data.curve
      .map((v) =>
        [
          Math.round(26 + (430 * (v.rpm - engine.idleRpm)) / (engine.limiterRpm - engine.idleRpm)),
          Math.round(183 - (160 * v[key]) / max),
        ].join(","),
      )
      .join(" ");
  const preset = p?.tuningPresets.find((t) => t.id === "preset-" + car?.id.slice(-80));
  function save(asPreset: boolean) {
    if (!p || !car) return;
    try {
      const tune = parseTune(config, draft);
      if (asPreset)
        runtime.updateGarage({
          ...p,
          tuningPresets: [
            ...p.tuningPresets.filter((t) => t !== preset),
            { id: "preset-" + car.id.slice(-80), vehicleId: car.id, name: "Drag", values: tune },
          ],
        });
      else runtime.updateGarage(replace(p, { ...car, tune }));
      set(asPreset ? "Preset saved" : "Applied");
    } catch (e) {
      set((e as Error).message);
    }
  }
  const describe = (n: number) => (rule.key === "diff" ? ["Open", "LSD", "Locked"][n] : n + " " + rule.unit);
  return (
    <main id="main-content" className="game-screen shop-floor">
      <section className="panel dyno">
        <div className="row">
          <h2>Dyno</h2>
          <Tabs label="Dyno chart" items={["HP", "Torque"] as const} active={metric} select={metricSet} />
        </div>
        <svg viewBox="0 0 480 215" role="img" aria-label={metric + " versus RPM"}>
          {Array.from({ length: 9 }, (_, i) => (
            <path key={i} d={`M26 ${23 + i * 20}h430 M${26 + i * 53.75} 23v160`} stroke="#2b4361" fill="none" />
          ))}
          <polyline points={points(before)} fill="none" stroke="#ffb354" strokeWidth="6" strokeDasharray="10 4" />
          <polyline points={points(after)} fill="none" stroke="#59fff3" strokeWidth="3" />
          <g fill="white" fontFamily="Jersey" fontSize="21">
            <text x="26" y="207">
              {engine.idleRpm}
            </text>
            <text x="456" y="207" textAnchor="end">
              {engine.limiterRpm} RPM
            </text>
          </g>
        </svg>
        <div className="row">
          <span>Saved {before[key]}</span>
          <strong>
            Preview {after[key]} {key === "hp" ? "HP" : "Nm"}
          </strong>
        </div>
      </section>
      <section className="panel fitting tune">
        <h3>{vehicle.name}</h3>
        <select
          aria-label="Tuning category"
          value={index}
          onChange={(e) => {
            set("");
            select(+e.target.value);
          }}
        >
          {rules.map((r, i) => (
            <option value={i} key={r.key}>
              {r.label}
            </option>
          ))}
        </select>
        <Pager label="setting" index={index} change={select} count={rules.length}>
          <h2>{describe(value)}</h2>
        </Pager>
        <div className="row">
          <button aria-label="Decrease" disabled={value <= rule.min} onClick={() => edit(value - rule.step)}>
            −
          </button>
          <input
            type="range"
            min={rule.min}
            max={rule.max}
            step={rule.step}
            value={value}
            onChange={(e) => edit(+e.target.value)}
            aria-label={rule.label}
          />
          <button aria-label="Increase" disabled={value >= rule.max} onClick={() => edit(value + rule.step)}>
            +
          </button>
        </div>
        <small role="status">
          {notice || "Factory " + describe(rule.base) + " • " + rule.min + "–" + rule.max}
        </small>
        <div className="row">
          <button
            onClick={() => {
              set("");
              change({});
            }}
          >
            Reset
          </button>
          {car ? (
            <button className="primary" onClick={() => save(false)}>
              Apply
            </button>
          ) : (
            <Link className="button" href={"/shop?tab=cars&id=" + vehicle.id}>
              Buy car
            </Link>
          )}
        </div>
      </section>
      <nav className="work-links">
        <Link className="button" href="/garage">
          Garage
        </Link>
        <button className="button" disabled={!car} onClick={() => save(true)}>
          Save preset
        </button>
        <button
          className="button"
          disabled={!preset}
          onClick={() => {
            try {
              change(parseTune(config, preset!.values));
              set("Preset loaded");
            } catch {
              set("Preset incompatible");
            }
          }}
        >
          Load
        </button>
      </nav>
    </main>
  );
}
