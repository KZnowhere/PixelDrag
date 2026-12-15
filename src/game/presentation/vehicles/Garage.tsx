"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { vehiclePlatforms } from "../../domain/vehicles/platform";
import { ReferenceBuilds } from "./ReferenceBuilds";
import { kairoBuilds, planKairoBuild } from "../../domain/vehicles/kairoBuilds";
import { d300Spec } from "../../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { appearance, installed, applyAppearance, previewAppearance, restoreFactoryAppearance, partRegistry } from "../../domain/store";
import type { StyleField } from "../../domain/parts/style";
import { rating, classNames } from "../../domain/performance";
import { garageLinks } from "../../application/navigation";
import Link from "next/link";
import { vehicleRegistry as catalog } from "../../domain/vehicles/catalog";
import { categoryRegistry } from "../../domain/vehicles/categories";
import { playableCatalog } from "../../domain/vehicles/availability";
import type { VehicleConfiguration } from "../../domain/vehicles/definitions";
import { active, replace, conversionPreview, styleOptions, truckOptions, type Style } from "../../domain/workshop";
import { useSelectedVehicle } from "./VehicleCatalogPanel";
import { useGameRuntime } from "../GameProvider";
import { usePlayerProfile } from "../profile/usePlayerProfile";
import { useProfileSession } from "../save/SaveProvider";
import { Tabs, Money, Pager, Icon, PixelDialog } from "../ui/Pixel";
import { useTranslation } from "../settings/useSettings";
import { Bay, Specs } from "./Bay";
import { manifests } from "../art/manifest";
import { resolveLook } from "../art/visualLayout";

const trimLabels: Record<StyleField, string> = {
  paint: "Paint", stripe: "Livery", wing: "Spoiler", kit: "Body kit", wheel: "Wheels",
  pipe: "Exhaust", cage: "Roll cage", offset: "Offset", finish: "Finish", hood: "Hood",
  flares: "Fenders", cover: "Bed cover", bar: "Wheelie bar", chute: "Parachute", custom: "Custom paint",
};
import { workshopTabs, workshopTabFromQuery, type WorkshopTab } from "./customizationView";
const cars = playableCatalog.listVehicles().filter(v => !!manifests[v.id]),
  tabs = workshopTabs;
const pickupTabs = [...tabs, "Presets"] as const;
const categories = ["Engine", "Drivetrain", "Transmission"] as const;
export function Garage() {
  const t = useTranslation();
  const player = usePlayerProfile(),
    runtime = useGameRuntime(),
    session = useProfileSession();
  const vehicle = useSelectedVehicle(),
    p = player?.progression,
    owned = active(p, vehicle.id);
  const pi = rating(vehicle.id, p);
  const config = owned?.configuration ?? catalog.stockConfiguration(vehicle.id);
  const [details, showPlan] = useState(false),
    [itemIndex, setItem] = useState(0);
  const [pit, openPit] = useState(false);
  const [page, flip] = useState<"Specs" | "Installed" | "Factory" | "Class">("Specs");
  const [inspect, show] = useState(false);
  const params = useSearchParams();
  const [requestedTab, set] = useState<WorkshopTab>(() => workshopTabFromQuery(params.get("tab")));
  const [preset, selectPreset] = useState(1);
  const [onlyOwned, filter] = useState(false),
    [error, setError] = useState(""),
    [busy, lock] = useState(false);
  const [draft, edit] = useState<Style>({}),
    [part, choose] = useState<StyleField>("paint");
  const [target, swap] = useState<Partial<VehicleConfiguration>>({});
  const [category, section] = useState<(typeof categories)[number]>("Engine");
  const playableOwned = p?.vehicles.filter(v => playableCatalog.has(v.configuration.vehicleId) && !!manifests[v.configuration.vehicleId]) ?? [];
  const options = !playableCatalog.fixtures || (onlyOwned && playableOwned.length)
    ? playableOwned.map(v => catalog.getVehicle(v.configuration.vehicleId))
    : cars;
  const pickup = manifests[vehicle.id].pickup;
  const tab = p?.bracket ? "Appearance" : requestedTab === "Presets" && (!pickup || !owned) ? "Overview" : requestedTab;
  const preview = pickup && owned && p && tab === "Presets"
    ? planKairoBuild(p, owned.id, kairoBuilds[preset])
    : undefined;
  const manifest = manifests[vehicle.id];
  const locked = part === "pipe" && !!installed(owned, "Exhaust tip");
  const draftCar = owned ?? { id: "display", configuration: config };
  const [showDraft, showPreview] = useState(true);
  const draftLook = resolveLook(manifest,appearance(tab === "Appearance" ? previewAppearance(draftCar, draft) : draftCar));
  const look = showDraft ? draftLook : resolveLook(manifest,appearance(draftCar));
  const trimField = part === "wheel" ? "wheelOverride" : part === "pipe" ? "pipeOverride" : part;
  const select = (i: number) => {
    if (!options[i]) return;
    const car = !playableCatalog.fixtures || onlyOwned ? playableOwned[i] : active(p, options[i].id);
    if (car && p) runtime.updateGarage({ ...p, activeVehicleId: car.id });
    else runtime.selectVehicle(options[i].id);
    edit({});
    swap({});
    choose("paint");
    setError("");
  };
  const proposal = { ...config, ...target };
  const { engine, drive, transmission } = runtime.getSetup().powertrain;
  let plan: ReturnType<typeof conversionPreview> | undefined;
  let cost = 0,
    warning = "",
    toFit = config;
  try {
    const q = conversionPreview(owned ?? { id: "loan", configuration: config }, target);
    plan = q;
    cost = q.cost;
    toFit = q.configuration;
  } catch (e) {
    warning = (e as Error).message;
  }
  const apply = async () => {
    if (!owned || !p || busy) return;
    if (tab === "Performance" && cost > (player?.credits ?? 0)) {
      setError("Insufficient credits");
      return;
    }
    setError("");
    lock(true);
    try {
      if (tab === "Appearance")
        runtime.updateGarage(applyAppearance(p, owned, draft));
      else
        await session.transact(
          { id: crypto.randomUUID(), kind: "service", reference: owned.id, amount: cost },
          (garage) => replace(garage, { ...owned, tune: plan?.retainedTune, configuration: toFit }),
        );
      swap({});
      edit({});
    } catch (e) {
      setError((e as Error).message);
    } finally {
      lock(false);
    }
  };
  const field =
    category === "Engine" ? "engineId" : category === "Transmission" ? "transmissionId" : "layout";
  const choices =
    category === "Engine"
      ? catalog.listEngines()
      : category === "Transmission"
        ? catalog.listTransmissions()
        : ["FWD", "RWD", "AWD"].map((id) => ({ name: id, id }));
  return (
    <main id="main-content" className="game-screen shop-floor" aria-label="Vehicle catalog">
      <Bay id={vehicle.id} look={preview ? appearance(preview.car) : look}>
        <div className="nameplate">
          <small>
            {preview ? "PREVIEW · " + kairoBuilds[preset].name : <>
              {owned ? "OWNED" : "TEST CAR"} • {categoryRegistry.get(vehicle.category).label} · {pi.grade} {pi.points}
            </>}
          </small>
          <h2>{vehicle.name}</h2>
        </div>
        {tab === "Appearance" && Object.keys(draft).length ? <button className="inspect" aria-pressed={showDraft} onClick={() => showPreview(!showDraft)}>{showDraft ? "Preview" : "Current"}</button> : <button className="inspect" onClick={() => show(true)}>Specs</button>}
      </Bay>
      {details && plan && (
        <PixelDialog title="Conversion" close={() => showPlan(false)}>
          <div className="stack">
            <strong>
              {plan.before.drive.layout} → {plan.after.drive.layout} · <Money credits={plan.cost} />
            </strong>
            <small>
              Mass {plan.before.massKg} → {plan.after.massKg} kg · Front{" "}
              {Math.round(plan.before.frontMassFraction * 100)} →{" "}
              {Math.round(plan.after.frontMassFraction * 100)}%
            </small>
            <small>
              Drive efficiency {Math.round(plan.before.drive.efficiency * 100)} →{" "}
              {Math.round(plan.after.drive.efficiency * 100)}%
            </small>
            <small>New fittings · {plan.required.join(", ") || "None"}</small>
            <small>{plan.retainedTune ? "Resets differential and torque split" : "Conversion resets the active tune"}</small>
          </div>
        </PixelDialog>
      )}
      {pit && (
        <PixelDialog title="Garage" close={() => openPit(false)}>
          <nav className="game-nav menu-dialog">
            {garageLinks.map(([name, url]) => (
              <Link
                key={url}
                href={url}
                onClick={() => {
                  if (url.startsWith("/play")) runtime.reset();
                  openPit(false);
                }}
              >
                {name}
              </Link>
            ))}
          </nav>
        </PixelDialog>
      )}
      {inspect && (
        <PixelDialog title={vehicle.name} close={() => show(false)}>
          <Tabs
            label="Inspect build"
            items={["Specs", "Installed", "Factory", "Class"] as const}
            active={page}
            select={flip}
          />
          {page === "Class" ? (
            <div className="stack">
              <h3>
                {pi.grade} {pi.points} · {classNames[pi.rank]}
              </h3>
              <small>Standing start · Prepared strip · {pi.wheel} wheel HP</small>
              <div className="row">
                {Object.values(pi.time).map((n, i) => (
                  <span key={i}>
                    {["¼", "½", "1"][i]} mi
                    <br />
                    {n ? n.toFixed(2) + " s" : "DNF"}
                  </span>
                ))}
              </div>
            </div>
          ) : page === "Installed" ? (
            <div className="stack">
              <p>
                {engine.name} · {drive.layout}
              </p>
              <p>{transmission.name}</p>
              <div>
                {owned?.installed?.length ? (
                  <Pager
                    label="installed part"
                    count={owned.installed.length}
                    index={itemIndex % owned.installed.length}
                    change={setItem}
                  >
                    <span>{partRegistry.get(owned.installed[itemIndex % owned.installed.length]).name} · {partRegistry.get(owned.installed[itemIndex % owned.installed.length]).kind}</span>
                  </Pager>
                ) : (
                  "Factory equipment"
                )}
              </div>
              <Link href="/shop?tab=inventory" className="button">
                Inventory
              </Link>
            </div>
          ) : page === "Factory" ? (
            <>
              <Specs config={catalog.stockConfiguration(vehicle.id)} compare={config} />
              {pickup && <div className="specs">
                <small>{d300Spec.manufacturer} · {d300Spec.year} · {d300Spec.fuelSystem} · {d300Spec.tankL} L</small>
                <small>215/70 R15 · {d300Spec.clearanceMm} mm clearance</small>
                <small>{d300Spec.front} / {d300Spec.rear}</small>
              </div>}
            </>
          ) : (
            <dl className="vehicle-data">
              <dt>Length</dt>
              <dd>{vehicle.lengthM} m</dd>
              <dt>Wheelbase</dt>
              <dd>{vehicle.wheelbaseM} m</dd>
              <dt>Layouts</dt>
              <dd>{vehiclePlatforms[vehicle.platformId].layouts.join(" · ")}</dd>
              <dt>Engine</dt>
              <dd>{engine.name}</dd>
              <dt>Redline</dt>
              <dd>{engine.redlineRpm} RPM</dd>
              <dt>Final drive</dt>
              <dd>
                {transmission.finalDriveRatio} · {drive.layout}
              </dd>
              <dt>Fittings</dt>
              <dd>{config.conversionParts?.join(", ") || "Stock"}</dd>
            </dl>
          )}
        </PixelDialog>
      )}
      <section className="panel fitting" aria-label="Workshop">
        <Tabs
          items={p?.bracket ? (["Appearance"] as const) : pickup && owned ? pickupTabs : tabs}
          active={tab}
          label="Workshop sections"
          select={(v) => {
            set(v);
            setError("");
            swap({});
            edit({});
            showPreview(true);
          }}
        />
        {preview && player ? (
          <ReferenceBuilds plan={preview} index={preset} select={selectPreset}
            credits={player.credits} done={() => set("Overview")} />
        ) : tab === "Overview" ? (
          <>
            <Pager
              label="vehicle"
              count={options.length}
              index={Math.max(0, options.indexOf(vehicle))}
              change={select}
            >
              <select
                id="preview-vehicle"
                aria-label="Preview vehicle"
                value={vehicle.id}
                onChange={(e) => select(options.findIndex((o) => o.id === e.target.value))}
              >
                {options.map((v, i) => (
                  <option key={i} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </Pager>
            <Specs
              config={config}
              applied={runtime.getSetup().powertrain}
              ecu={runtime.getSetup().ecu}
              tires={installed(owned, "Tires")?.name}
            />
            <div className="row">
              <button
                disabled={!p?.vehicles.length}
                aria-pressed={onlyOwned}
                onClick={() => {
                  if (!onlyOwned && p && playableOwned.length)
                    runtime.updateGarage({ ...p, activeVehicleId: owned?.id ?? playableOwned[0].id });
                  filter(!onlyOwned);
                }}
              >
                Owned · {playableOwned.length}
              </button>
              <Link className="button primary" href="/play">
                <Icon name="race" />
                Race
              </Link>
            </div>
          </>
        ) : tab === "Appearance" ? (
          <>
            <select
              aria-label="Appearance"
              value={part}
              onChange={(e) => choose(e.target.value as StyleField)}
            >
              {Object.keys(pickup ? truckOptions : styleOptions).map((name) => (
                <option key={name} value={name}>
                  {trimLabels[name as StyleField]}
                </option>
              ))}
            </select>
            {locked && <small>Remove equipped exhaust tip in Inventory to change its appearance.</small>}
            <div className="swatches">
              {part === "custom" && (
                <input type="color" aria-label="Custom body color"
                  value={"#" + ((draftLook.custom || 0x3053d9) - 1).toString(16).padStart(6, "0")}
                  onChange={e => { showPreview(true); edit({ ...draft, custom: parseInt(e.target.value.slice(1), 16) + 1 }); }} />
              )}
              {(pickup ? truckOptions[part] : styleOptions[part as keyof typeof styleOptions]).map((name, i) => (
                <button
                  key={name}
                  aria-pressed={!(part === "paint" && draftLook.custom) && (draftLook[part] ?? 0) === i}
                  disabled={locked}
                  onClick={() => { showPreview(true); edit({ ...draft, ...(pickup && part === "paint" && { custom: 0 }), [part]: i, [trimField]: i }); }}
                >
                  {part === "paint" && (
                    <i
                      style={{
                        background: ["#39eed1", "#f3f6ff", "#ff982c", "#ff315e", "#3886ff", "#ae67ff"][i],
                      }}
                    />
                  )}
                  {name}
                </button>
              ))}
            </div>
            <div className="rim-entry">
            <Link className="button" href="/shop?tab=cosmetics&category=Wheels"><i aria-hidden="true"/>{t("Wheels")}</Link>
            {owned && p && <button disabled={busy} onClick={() => {
              if (!window.confirm("Restore appearance defaults and unequip cosmetic parts? Mechanical parts and inventory are retained.")) return;
              try { runtime.updateGarage(restoreFactoryAppearance(p, owned)); edit({}); setError(""); }
              catch (e) { setError((e as Error).message); }
            }}>Restore appearance</button>}
            </div>
          </>
        ) : (
          <>
            <select
              aria-label="Assembly"
              value={category}
              onChange={(e) => section(e.target.value as typeof category)}
            >
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select
              aria-label={category}
              value={proposal[field] ?? vehicle.drivetrain}
              onChange={(e) => swap({ ...target, [field]: e.target.value })}
            >
              {choices.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {warning ? (
              <p role="alert">{warning}</p>
            ) : (
              <button onClick={() => showPlan(true)}>
                Compare · {plan?.after.drive.layout} · {plan?.after.massKg} kg
              </button>
            )}
          </>
        )}
        {tab === "Appearance" && <small className="part-kind">Appearance only · Free trim · No performance change</small>}
        {!preview && tab !== "Overview" && owned && (
          <div className="row"><button
            className="primary"
            onClick={() => void apply()}
            disabled={
              busy ||
              (tab === "Performance" && !!warning) ||
              (tab === "Performance" ? !cost : !Object.keys(draft).length)
            }
          >
            Apply {tab === "Performance" && <Money credits={cost} />}
          </button>{tab === "Appearance" && Object.keys(draft).length > 0 && <button disabled={busy} onClick={() => { edit({}); showPreview(true); }}>Cancel</button>}</div>
        )}
        {p?.vehicles.some(car => !playableCatalog.has(car.configuration.vehicleId)) && (
          <Link className="button" href="/garage?tab=archive">Saved vehicle archive</Link>
        )}
        {!owned && (
          <Link className="button" href={"/shop?tab=cars&id=" + vehicle.id}>
            Dealership
          </Link>
        )}
        {error && (
          <PixelDialog title="Workshop" close={() => setError("")}>
            <p role="alert">{error}</p>
          </PixelDialog>
        )}
      </section>
      <nav className="work-links">
        <Link className="button" href={tab === "Appearance" ? "/shop?tab=cosmetics" : "/shop?tab=parts"}>
          <Icon name="tool" />
          {tab === "Appearance" ? "Cosmetics" : "Parts"}
        </Link>
        <Link className="button" href={p?.bracket ? "/garage?tab=events" : "/garage?tab=tune"}>
          <Icon name="tune" />
          {p?.bracket ? "Cup" : "Tune"}
        </Link>
        <button className="button" onClick={() => openPit(true)}>
          <Icon name="menu" /> Hub
        </button>
      </nav>
    </main>
  );
}
