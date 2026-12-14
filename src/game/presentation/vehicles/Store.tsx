"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { vehicleRegistry as catalog } from "../../domain/vehicles/catalog";
import { categoryRegistry } from "../../domain/vehicles/categories";
import { playableCatalog } from "../../domain/vehicles/availability";
import { rating, ranks, classNames } from "../../domain/performance";
import { emptyProgression } from "../../domain/progression";
import { active } from "../../domain/workshop";
import {
  acquire,
  appearance,
  compatible,
  installedFor,
  equipmentSlot,
  partCategory,
  previewEquipment,
  projectInventory,
  parts,
  price,
  quantity,
  reserved,
  stock,
  toggle,
  type Part,
} from "../../domain/store";
import { useOptionalSelectedVehicle } from "./VehicleCatalogPanel";
import { CatalogUnavailable } from "./CatalogUnavailable";
import { projectVehicleOwnership } from "../../domain/vehicles/legacyOwnership";
import { useGameRuntime } from "../GameProvider";
import { usePlayerProfile } from "../profile/usePlayerProfile";
import { useProfileSession } from "../save/SaveProvider";
import { Tabs, Money, Pager, PixelDialog } from "../ui/Pixel";
import { Events } from "./Events";
import { Bay, Specs } from "./Bay";

const tabs = ["Cars", "Parts", "Inventory"] as const;
const cars = playableCatalog.listVehicles();
const stockLabel: Record<string, string> = {
  Tires: "0.88 μ",
  Springs: "62 kN/m",
  Wheels: "OEM",
  Exhaust: "Steel",
  "Exhaust tip": "Steel",
};
const glyphs: Record<string, string> = {
  Tires: "M4 0h8v2h2v2h2v8h-2v2h-2v2H4v-2H2v-2H0V4h2V2h2zM5 5v6h6V5z",
  Wheels:
    "M4 1h8v2h2v2h2v6h-2v2h-2v2H4v-2H2v-2H0V5h2V3h2zM3 5v6l4-3zm10 0-4 3 4 3zM5 3l3 4 3-4zm0 10h6l-3-4z",
  Springs: "M2 0h12v2H2zm1 3h10v2H3zM2 6h12v2H2zm1 3h10v2H3zm-1 3h12v2H2zM7 0h2v16H7z",
  Exhaust: "M0 6h4V3h9v3h3v4h-3v3H4v-3H0z",
};
export function Store() {
  const selected = useOptionalSelectedVehicle();
  // CatalogGate guarantees a nonempty released catalog. This is a display model only.
  const preview = selected ?? cars[0];
  return preview ? <StoreWithCatalog v={preview} /> : <CatalogUnavailable section="Shop" />;
}

function StoreWithCatalog({ v }: { v: (typeof cars)[number] }) {
  const search = useSearchParams(),
    session = useProfileSession(),
    player = usePlayerProfile(),
    runtime = useGameRuntime();
  const p = player?.progression ?? emptyProgression(),
    owned = active(p, v.id);
  const [tab, set] = useState<(typeof tabs)[number]>(
    tabs.find((t) => t.toLowerCase() === search.get("tab")) ?? "Parts",
  );
  const [filter, choose] = useState("All"),
    [index, select] = useState(
      Math.max(
        0,
        cars.findIndex((c) => c.id === search.get("id")),
      ),
    );
  const [part, pick] = useState<Part>(parts[0]),
    [limit, resize] = useState(3);
  const [action, confirm] = useState<"buy" | "sell" | null>(null),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  useEffect(() => {
    const adapt = () => resize(innerHeight < 550 ? 3 : innerWidth > 1000 && innerHeight > 700 ? 9 : 6);
    adapt();
    window.addEventListener("resize", adapt);
    return () => window.removeEventListener("resize", adapt);
  }, []);
  if (p.bracket) return playableCatalog.fixtures || (runtime.getSnapshot().selectedVehicleId !== null &&
      !projectVehicleOwnership(p).blockedEvent) ? <Events /> :
      <CatalogUnavailable section="Shop" blockedEvent />;
  const dealer = tab === "Cars",
    inv = tab === "Inventory";
  const models = cars.filter(
    (c) =>
      filter === "All" ||
      c.category === filter ||
      c.drivetrain === filter ||
      (ranks.some((r) => r === filter) && rating(c.id).grade === filter),
  );
  if (dealer && models.length === 0) return (
    <main id="main-content" className="game-screen catalog-unavailable">
      <section className="panel catalog-notice" aria-label="Catalog">
        <h1>Dealership</h1>
        <p>No vehicles match this filter.</p>
        <button onClick={() => { choose("All"); select(0); }}>Clear filter</button>
        <Link className="button" href="/garage">Garage</Link>
      </section>
    </main>
  );
  const model = dealer ? models[index % models.length] : v;
  const pi = dealer ? rating(model.id) : null;
  const atDealer = p.vehicles.find((c) => c.configuration.vehicleId === model.id);
  const inventory = inv ? projectInventory(p) : null;
  const available = parts.filter(t => (filter === "All" || equipmentSlot(t) === filter ||
    (filter === "Cosmetic" && partCategory(t) === "cosmetic") ||
    (filter === "Performance" && partCategory(t) === "performance")) && (!inv || quantity(p, t)));
  const item = available.find((t) => t === part) ?? available[0];
  const page = item ? Math.floor(available.indexOf(item) / limit) : 0;
  const charge = dealer ? price(model) : (item?.price ?? 0);
  const current = item && installedFor(owned, item),
    fit = item && compatible(v, item, owned);
  const transact = async () => {
    if (busy || !action || (dealer ? !playableCatalog.has(model.id) || !!atDealer : !item)) return;
    if (action === "buy" && charge > (player?.credits ?? 0)) {
      fail("Insufficient credits");
      return;
    }
    lock(true);
    fail("");
    try {
      const id = crypto.randomUUID(),
        selling = action === "sell";
      await session.transact(
        {
          id,
          kind: dealer ? "vehiclePurchase" : selling ? "partSale" : "partPurchase",
          reference: dealer ? model.id : item.id,
          amount: selling ? Math.floor(charge / 2) : charge,
        },
        (garage) => (dealer ? acquire(garage, id, model.id) : stock(garage, item, selling ? -1 : 1)),
      );
      confirm(null);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      lock(false);
    }
  };
  const look = appearance(owned);
  const preview =
    item && fit && (!inv || current !== item)
      ? appearance(previewEquipment(owned ?? { id: "display", configuration: catalog.stockConfiguration(v.id) }, item))
      : look;
  return (
    <main id="main-content" className="game-screen shop-floor">
      <Bay id={model.id} look={dealer ? {} : preview} showroom>
        <div className="nameplate">
          <small>
            {pi ? categoryRegistry.get(model.category).label + " · " + pi.grade + " " + pi.points : owned ? "OWNED" : "PREVIEW"}
          </small>
          <h2>{model.name}</h2>
        </div>
      </Bay>
      <section className="panel fitting store" aria-label="Catalog">
        <Tabs
          items={tabs}
          label="Catalog"
          active={tab}
          select={(t) => {
            set(t);
            choose("All");
            select(0);
          }}
        />
        <div className="row">
          <select
            aria-label="Category"
            value={filter}
            onChange={(e) => {
              choose(e.target.value);
              select(0);
            }}
          >
            {["All", ...new Set(dealer ? cars.map((c) => c.category) : ["Cosmetic", "Performance", ...parts.map(equipmentSlot)])].map((f) => (
              <option key={f} value={f}>
                {dealer && f !== "All" ? categoryRegistry.get(f).label :
                  !dealer && v.splitTires && f === "Tires" ? "Rear tires" : f}
              </option>
            ))}
            {dealer && (
              <>
                <optgroup label="Drive">
                  {["FWD", "RWD", "AWD"].map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </optgroup>
                <optgroup label="Stock class">
                  {ranks.map((r, i) => (
                    <option key={r} value={r}>
                      {r} · {classNames[i]}
                    </option>
                  ))}
                </optgroup>
              </>
            )}
          </select>
          <Pager
            label={dealer ? "car" : "page"}
            count={dealer ? models.length : Math.max(1, Math.ceil(available.length / limit))}
            index={dealer ? index % models.length : page}
            change={(i) => (dealer ? select(i) : pick(available[i * limit]))}
          />
        </div>
        {dealer ? (
          <Specs
            config={catalog.stockConfiguration(model.id)}
            compare={owned?.configuration ?? (playableCatalog.fixtures ? catalog.stockConfiguration(v.id) : undefined)}
          />
        ) : item ? (
          <>
            <div className="part-grid">
              {available.slice(page * limit, page * limit + limit).map((t) => (
                <button key={t.id} aria-label={t.name} aria-pressed={item === t} onClick={() => pick(t)}>
                  <svg aria-hidden="true" className="icon" viewBox="0 0 16 16" shapeRendering="crispEdges">
                    <path
                      d={glyphs[t.slot] ?? "M5 0h6v3h4v4h-2v8H3V7H1V3h4zM6 6v5h4V6z"}
                      fillRule="evenodd"
                      fill="currentColor"
                    />
                  </svg>
                  <span>
                    {t.id}
                    <small>
                      {" "}
                      ×{quantity(p, t)}
                      {installedFor(owned, t) === t ? " ✓" : ""}
                    </small>
                  </span>
                </button>
              ))}
            </div>
            <div>
              <h3>
                {item.name} · {item.stat}
              </h3>
              <small>
                {!fit
                  ? "Incompatible"
                  : current === item
                    ? "Installed"
                    : "Fits • " + (current?.stat ?? stockLabel[equipmentSlot(item)] ?? "OEM") + " → " + item.stat}
              </small>
            </div>
          </>
        ) : (
          <p>No parts here. Visit Parts to stock up.</p>
        )}
        {inv && inventory && inventory.unknown.length > 0 && <small>Historical items retained: {inventory.unknown.reduce((sum, row) => sum + row.quantity, 0)} (not equipable)</small>}
        {!player ? (
          <Link href="/profile" className="button primary">
            Create profile {(!inv || item) && <Money credits={charge} />}
          </Link>
        ) : dealer && atDealer ? (
          <Link
            className="button"
            onClick={() => runtime.updateGarage({ ...p, activeVehicleId: atDealer.id })}
            href="/garage"
          >
            Owned · Drive
          </Link>
        ) : inv ? (
          item && (
            <div className="row">
              {owned ? (
                <button
                  className="primary"
                  disabled={!fit || (current !== item && quantity(p, item) <= reserved(p, item))}
                  onClick={() => {
                    try { runtime.updateGarage(toggle(p, owned, item)); fail(""); }
                    catch (e) { fail((e as Error).message); }
                  }}
                >
                  {current === item ? "Remove" : "Install"}
                </button>
              ) : (
                <Link href="/garage" className="button">
                  Select car
                </Link>
              )}
              <button disabled={quantity(p, item) <= reserved(p, item)} onClick={() => confirm("sell")}>
                Sell <Money credits={Math.floor(charge / 2)} />
              </button>
            </div>
          )
        ) : (
          <button className="primary" disabled={!dealer && (!item || !fit)} onClick={() => confirm("buy")}>
            Buy <Money credits={charge} />
          </button>
        )}
      </section>
      <nav className="work-links">
        <Link href="/garage" className="button">
          Garage
        </Link>
        <Link href="/play" className="button">
          Race
        </Link>
      </nav>
      {error && !action && <PixelDialog title="Inventory" close={() => fail("")}><p role="alert">{error}</p></PixelDialog>}
      {action && (
        <PixelDialog
          title={action + " " + (dealer ? model.name : (item ?? part).name)}
          close={() => {
            confirm(null);
            fail("");
          }}
        >
          <p>
            Wallet <Money credits={player!.credits} />
          </p>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy} className="primary" onClick={() => void transact()}>
            Confirm <Money credits={action === "sell" ? Math.floor(charge / 2) : charge} />
          </button>
        </PixelDialog>
      )}
    </main>
  );
}
