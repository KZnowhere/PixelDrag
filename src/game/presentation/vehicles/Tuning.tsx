"use client";
import { appearance } from "../../domain/store";
import { Car } from "../art/Car";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSelectedVehicle } from "./VehicleCatalogPanel";
import { playableCatalog } from "../../domain/vehicles/availability";
import { CatalogUnavailable } from "./CatalogUnavailable";
import { projectVehicleOwnership } from "../../domain/vehicles/legacyOwnership";
import { Events } from "./Events";
import { Garage } from "./Garage";
import { useGameRuntime } from "../GameProvider";
import { usePlayerProfile } from "../profile/usePlayerProfile";
import { vehicleRegistry } from "../../domain/vehicles/catalog";
import { active, dyno, fitted, replace } from "../../domain/workshop";
import { ranges, parseTune, calibrate, type Tune } from "../../domain/tuning";
import { Pager, Tabs, PixelDialog } from "../ui/Pixel";

function advice(key: string) {
  if (key.startsWith("gear") || key === "final") return "Higher trades speed for pull";
  if (key.startsWith("gate") || key === "boost") return "Lower to reduce slip";
  const notes: Record<string, string> = {
    height: "Lower reduces transfer",
    tc: "Cuts gas on slip",
    shift: "Aim near peak HP",
    cap: "Limit torque to grip",
    rpm: "Stay above shift RPM",
    fuel: "Match fuel target",
    retard: "More cuts torque",
    diff: "Bias vs drag",
    split: "Send more to front",
    damping: "More slows pitch",
    front: "205 kPa for grip",
    rear: "205 kPa for grip",
    launch: "Lower on wheelspin",
    spray: "Delay for traction",
  };
  return notes[key] ?? "";
}
export function Workshop() {
  const params = useSearchParams();
  const vehicle = useSelectedVehicle(),
    player = usePlayerProfile();
  if (!playableCatalog.fixtures && player?.progression?.bracket &&
      projectVehicleOwnership(player.progression).blockedEvent)
    return <CatalogUnavailable section="Garage" blockedEvent />;
  if (!player?.progression?.bracket && params.get("tab") === "archive")
    return <CatalogUnavailable section="Garage" archive />;
  if ((player?.progression?.bracket && !["appearance","style"].includes(params.get("tab") ?? "")) || params.get("tab") === "events")
    return <Events key={player?.id + ":" + params.get("section")} />;
  return params.get("tab") === "tune" ? <Tuning key={vehicle.id + player?.id} /> : <Garage key={vehicle.id + ":" + (player?.id ?? "guest") + ":" + params.get("tab")} />;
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
  const [scope, scopeSet] = useState("Custom"),
    [sample, setSample] = useState(52),
    [testing, test] = useState(false);
  const [last, storeRun] = useState<typeof before>();
  const nitrous = car?.installed?.includes("n2o");
  const rules = ranges(config, nitrous, car?.installed),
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
  const presetId =
    "preset-" + (scope === "Custom" ? "" : scope + "-") + car?.id.slice(scope === "Custom" ? -80 : -76);
  const preset = p?.tuningPresets.find((t) => t.vehicleId === car?.id && t.id === presetId);
  const point = after.curve[sample];
  const wheel = point.hp * original.powertrain.drive.efficiency * original.powertrain.transmission.efficiency;
  const peak = after.curve.reduce((a, b) => (a.hp > b.hp ? a : b)).rpm;
  function save(asPreset: boolean) {
    if (!p || !car) return;
    try {
      const tune = parseTune(config, draft, nitrous, car.installed);
      if (asPreset)
        runtime.updateGarage({
          ...p,
          tuningPresets: [
            ...p.tuningPresets.filter((t) => t !== preset),
            { id: presetId, vehicleId: car.id, name: scope, values: tune },
          ],
        });
      else runtime.updateGarage(replace(p, { ...car, tune }));
      set(asPreset ? "Preset saved" : "Applied");
    } catch (e) {
      set((e as Error).message);
    }
  }
  const visual = <div className="body-mini"><Car id={vehicle.id} look={{...appearance(car),heightMm:draft.height??0}}/></div>;
  const describe = (n: number) => (rule.key === "diff" ? ["Open", "LSD", "Locked"][n] : n + " " + rule.unit);
  return (
    <main id="main-content" className="game-screen shop-floor">
      <section className="panel dyno">
        <div className="row">
          <button onClick={() => test(true)}>Dyno</button>
          {visual}
          <Tabs label="Dyno chart" items={["HP", "Torque"] as const} active={metric} select={metricSet} />
        </div>
        <svg viewBox="0 0 480 215" role="img" aria-label={metric + " versus RPM"}>
          {Array.from({ length: 9 }, (_, i) => (
            <path
              key={i}
              d={`M26 ${23 + i * 20}h430 M${26 + i * 53.75} 23v160`}
              stroke="#2b4361"
              fill="none"
            />
          ))}
          <polyline
            points={points(before)}
            fill="none"
            stroke="#ffb354"
            strokeWidth="6"
            strokeDasharray="10 4"
          />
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
        <div className="row">
          <h3>{vehicle.name}</h3>
          <select aria-label="Preset slot" value={scope} onChange={(e) => scopeSet(e.target.value)}>
            {["Custom", "Quarter", "Half", "Mile"].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </div>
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
        <small role="status" className="tune-note">
          {notice || "Stock " + describe(rule.base) + " · " + advice(rule.key)}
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
      {testing && (
        <PixelDialog title="Dyno sweep" close={() => test(false)}>
          <div className="dyno-read">
            {visual}
            <strong>
              {Math.round(point.rpm)} rpm · {Math.round(point.boost / 1000)} kPa · {Math.round(point.torque)}{" "}
              Nm
            </strong>
            <input
              aria-label="Dyno RPM"
              type="range"
              min="0"
              max="80"
              value={sample}
              onChange={(e) => setSample(+e.target.value)}
            />
            <span>
              Crank {point.hp.toFixed(1)} · Wheels {wheel.toFixed(1)} · Loss {(point.hp - wheel).toFixed(1)}{" "}
              HP
            </span>
            <span>
              Peak {after.hp} HP / {after.torque} Nm · Shift {Math.round(peak)}–
              {Math.round(Math.max(peak, Math.min(engine.redlineRpm, draft.rpm ?? Infinity)))} rpm
            </span>
            {last && (
              <small>
                Previous peak {last.hp} HP · {last.torque} Nm
              </small>
            )}
            <div className="row">
              <button
                onClick={() => {
                  storeRun(after);
                  test(false);
                }}
              >
                Record pull
              </button>
              <Link className="button" onClick={() => runtime.reset()} href="/play?mode=practice">
                Test saved
              </Link>
            </div>
          </div>
        </PixelDialog>
      )}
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
              change(parseTune(config, preset!.values, nitrous, car?.installed));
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
