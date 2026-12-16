"use client";
import { BodyShop } from "./BodyShop";
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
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
  partRegistry,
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
import { WheelShop } from "./WheelShop";
import { useTranslation } from "../settings/useSettings";
import { Events } from "./Events";
import { Bay, Specs } from "./Bay";
import { manifests } from "../art/manifest";

import { shopTabs, shopTabFromQuery, rowsForTab, categoryOptions, rowsForCategory, type ShopTab } from "./customizationView";
const tabs = shopTabs;
const cars = playableCatalog.listVehicles().filter(v => !!manifests[v.id]);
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
  const preview = selected && manifests[selected.id] ? selected : cars[0];
  const params = useSearchParams();
  const player = usePlayerProfile();
  return preview ? <StoreWithCatalog key={preview.id + ":" + (player?.id ?? "guest") + ":" + params.toString()} v={preview} /> : <CatalogUnavailable section="Shop" />;
}

function StoreWithCatalog({ v }: { v: (typeof cars)[number] }) {
  const t = useTranslation();
  const search = useSearchParams(),
    session = useProfileSession(),
    player = usePlayerProfile(),
    runtime = useGameRuntime();
  const p = player?.progression ?? emptyProgression(),
    owned = active(p, v.id);
  const [requestedTab, set] = useState<ShopTab>(() => shopTabFromQuery(search.get("tab")));
  const tab = p.bracket && requestedTab !== "Inventory" ? "Cosmetics" : requestedTab;
  const [filter, choose] = useState(search.get("category")==="Body" && (tab==="Cosmetics"||tab==="Inventory") ? "Body" : search.get("category") === "Wheels" && tab === "Cosmetics" ? "Wheels" : search.get("category") === "Cosmetic" && tab === "Inventory" ? "Cosmetic" : search.get("category") === "Performance" && tab === "Inventory" ? "Performance" : "All"),
    [index, select] = useState(
      Math.max(
        0,
        cars.findIndex((c) => c.id === (search.get("id") ?? v.id)),
      ),
    );
  const [part, pick] = useState<Part>(parts[0]),
    [limit, resize] = useState(3);
  const [action, confirm] = useState<null | { kind: "buy" | "sell"; reference: string; profileId: string; vehicleId: string; amount: number; name: string; transactionId: string; dealer: boolean }>(null),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  const inFlight = useRef(false);
  const [showPreview, setPreview] = useState(true);
  useEffect(() => {
    const adapt = () => resize(innerHeight < 550 ? 3 : innerWidth > 1000 && innerHeight > 700 ? 9 : 6);
    adapt();
    window.addEventListener("resize", adapt);
    return () => window.removeEventListener("resize", adapt);
  }, []);
  const cosmeticCupRoute = ["cosmetics","cosmetic","appearance","inventory"].includes(search.get("tab") ?? "");
  if (p.bracket && (!cosmeticCupRoute || projectVehicleOwnership(p).blockedEvent)) return (runtime.getSnapshot().selectedVehicleId !== null &&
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
  const catalogRows = parts.filter(part => !p.bracket || partCategory(part) === "cosmetic").map(part => ({ id: part.id, part, slot: equipmentSlot(part), category: partCategory(part), owned: quantity(p, part) }));
  const rows = rowsForTab(catalogRows, tab);
  const categories = categoryOptions(inv ? catalogRows : rows, tab);
  const wheels = tab === "Cosmetics" || (inv && !!inventory?.cosmetic.some(row=>row.partId.startsWith("wheel_")));
  const body = tab==="Cosmetics" || inv;
  if (body) categories.push("Body");
  if (body && filter==="Body")
    return <BodyShop model={v} inventory={inv} back={()=>choose("All")} wheels={()=>choose(inv && wheels?"Cosmetic wheels":"Wheels")} />;
  if (inv && filter==="Wheels") return <WheelShop model={v} back={()=>choose("Body")} />;
  if (wheels) categories.push(inv ? "Cosmetic wheels" : "Wheels");
  if (wheels && filter === (inv ? "Cosmetic wheels" : "Wheels"))
    return <WheelShop model={v} back={() => choose("All")} />;
  const effectiveFilter = p.bracket && !categories.includes(filter) ? "All" : filter;
  const available = rowsForCategory(rows, effectiveFilter).map(row => row.part);
  const item = available.find((t) => t === part) ?? available[0];
  const page = item ? Math.floor(available.indexOf(item) / limit) : 0;
  const charge = dealer ? price(model) : (item?.price ?? 0);
  const current = item && installedFor(owned, item),
    fit = item && compatible(v, item, owned);
  const review = (kind: "buy" | "sell") => {
    if (!player || (!dealer && !item) || (dealer && (kind === "sell" || atDealer))) return;
    fail("");
    confirm({ kind, reference: dealer ? model.id : item!.id, profileId: player.id,
      vehicleId: model.id, amount: kind === "sell" ? Math.floor(charge / 2) : charge,
      name: dealer ? model.name : item!.name, transactionId: crypto.randomUUID(), dealer });
  };
  const transact = async () => {
    if (inFlight.current || !action) return;
    const order = action;
    if (!player || player.id !== order.profileId || model.id !== order.vehicleId || dealer !== order.dealer ||
        (dealer ? !playableCatalog.has(model.id) || !!atDealer || order.reference !== model.id : !item || item.id !== order.reference)) {
      fail("Selection changed. Close and review again."); return;
    }
    if (order.kind === "buy" && order.amount > player.credits) {
      fail("Insufficient credits");
      return;
    }
    inFlight.current = true;
    lock(true);
    fail("");
    try {
      const id = order.transactionId, selling = order.kind === "sell";
      await session.transact(
        {
          id,
          kind: dealer ? "vehiclePurchase" : selling ? "partSale" : "partPurchase",
          reference: order.reference,
          amount: order.amount,
        },
        (garage) => {
          if (order.dealer) return acquire(garage, id, order.reference);
          const selectedPart = parts.find(t => t.id === order.reference);
          if (!selectedPart) throw Error("Part unavailable");
          if (!selling && !compatible(v, selectedPart, active(garage, v.id))) throw Error("Incompatible part");
          return stock(garage, selectedPart, selling ? -1 : 1);
        },
      );
      confirm(null);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      inFlight.current = false;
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
      <Bay id={model.id} look={dealer ? {} : showPreview ? preview : look} showroom>
        <div className="nameplate">
          <small>
            {pi ? t("Factory Stock") + " · " + pi.grade + " " + pi.points : owned ? "OWNED" : "PREVIEW"}
          </small>
          <h2>{model.name}</h2>
        </div>
        {!dealer && item && fit && <button className="inspect preview-toggle" aria-pressed={showPreview}
          onClick={() => setPreview(!showPreview)}>{showPreview ? "Preview" : "Current"}</button>}
      </Bay>
      <section className="panel fitting store" aria-label="Catalog">
        <Tabs
          items={p.bracket ? (["Cosmetics","Inventory"] as const) : tabs}
          label="Catalog"
          active={tab}
          select={(t) => {
            if (inFlight.current) return;
            set(t);
            choose("All");
            select(0);
            setPreview(true);
            fail("");
          }}
        />
        <div className="row">
          <select
            aria-label="Category"
            value={effectiveFilter}
            onChange={(e) => {
              choose(e.target.value);
              select(0);
            }}
          >
            {(dealer ? ["All", ...new Set(cars.map(c => c.category))] : categories).map((f) => (
              <option key={f} value={f}>
                {dealer && f !== "All" ? categoryRegistry.get(f).label :
                  !dealer && v.splitTires && f === "Tires" ? "Rear tires" : t(f)}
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
            change={(i) => (dealer ? select(i) : available[i * limit] && pick(available[i * limit]))}
          />
        </div>
        {dealer ? (
          <Specs config={catalog.stockConfiguration(model.id)} />
        ) : item ? (
          <>
            <div className="part-grid">
              {available.slice(page * limit, page * limit + limit).map((t) => (
                <button key={t.id} aria-label={t.name} aria-pressed={item === t} onClick={() => { pick(t); setPreview(true); }}>
                  <svg aria-hidden="true" className="icon" viewBox="0 0 16 16" shapeRendering="crispEdges">
                    <path
                      d={glyphs[t.slot] ?? "M5 0h6v3h4v4h-2v8H3V7H1V3h4zM6 6v5h4V6z"}
                      fillRule="evenodd"
                      fill="currentColor"
                    />
                  </svg>
                  <span>
                    {t.name}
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
              <h3>{item.name} · {item.stat}</h3>
              <small className="part-kind">{partCategory(item) === "cosmetic" ? "Appearance only · No performance change" : partRegistry.get(item.id).kind === "FUNCTIONAL" ? "Functional · Performance + appearance" : "Mechanical · Performance"}</small>
              <small>
                {!fit ? "Incompatible" : current === item ? "Installed" : partCategory(item) === "cosmetic" ? "Fits · Visual preview" : "Fits • " + (current?.stat ?? stockLabel[equipmentSlot(item)] ?? "OEM") + " → " + item.stat}
              </small>
            </div>
          </>
        ) : (
          <p>{inv ? "No owned parts in this category." : "No parts in this category."}</p>
        )}
        {body && <div className="rim-entry">
          {wheels && <button onClick={()=>choose(inv ? "Cosmetic wheels" : "Wheels")}>
            <i aria-hidden="true"/>{t("Wheels")}
          </button>}
          <button onClick={()=>choose("Body")}>{t("Body parts")}</button>
          {!inv && <Link className="button compact-shop-link" href="/garage?tab=appearance">{t("Free appearance options")}</Link>}
        </div>}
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
              <button disabled={quantity(p, item) <= reserved(p, item)} onClick={() => review("sell")}>
                Sell <Money credits={Math.floor(charge / 2)} />
              </button>
            </div>
          )
        ) : (
          <button className="primary" disabled={!dealer && (!item || !fit)} onClick={() => review("buy")}>
            Buy <Money credits={charge} />
          </button>
        )}
      </section>
      <nav className="work-links">
        <Link href={p.bracket ? "/garage?tab=appearance" : "/garage"} className="button">
          Garage
        </Link>
        <Link href={p.bracket ? "/garage?tab=events" : "/play"} className="button">
          {p.bracket ? "Cup" : "Race"}
        </Link>
      </nav>
      {error && !action && <PixelDialog title="Inventory" close={() => fail("")}><p role="alert">{error}</p></PixelDialog>}
      {action && (
        <PixelDialog
          title={action.kind + " " + action.name}
          close={() => {
            if (!inFlight.current) { confirm(null); fail(""); }
          }}
        >
          {action.dealer && <p>{t("Factory Stock — no aftermarket parts included.")}</p>}
          <p>
            Wallet <Money credits={player?.credits ?? 0} />
          </p>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy || (action.kind === "buy" && action.amount > (player?.credits ?? 0))} className="primary" onClick={() => void transact()}>
            Confirm <Money credits={action.amount} />
          </button>
        </PixelDialog>
      )}
    </main>
  );
}
