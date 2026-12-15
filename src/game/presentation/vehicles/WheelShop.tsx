"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { rimSelection, selectRims, wheelFinishIds, type Rim, type WheelTarget } from "../../domain/parts/wheels";
import { emptyProgression } from "../../domain/progression";
import { appearance, equipRims, wheelOptions } from "../../domain/store";
import type { ChassisDefinition } from "../../domain/vehicles/definitions";
import { active } from "../../domain/workshop";
import { useGameRuntime } from "../GameProvider";
import { rimSprite } from "../art/rims";
import { palette } from "../art/rims/palettes";
import { usePlayerProfile } from "../profile/usePlayerProfile";
import { useProfileSession } from "../save/SaveProvider";
import { useTranslation } from "../settings/useSettings";
import { Icon, Money, PixelDialog } from "../ui/Pixel";
import { Bay } from "./Bay";

const targetNames = {front:"Front", rear:"Rear", both:"Both"};
const finishName = (id: string) => id.replace(/-/g," ").replace(/\b\w/g, c=>c.toUpperCase());
const hex = (n: number) => "#" + n.toString(16).padStart(6,"0");

function Detail({ rim }: {rim: Rim}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    ctx.clearRect(0,0,128,128);
    ctx.drawImage(rimSprite(rim,128),0,0);
  }, [rim]);
  return <canvas className="rim-detail" ref={ref} width={128} height={128} aria-hidden="true" />;
}

export function WheelShop({ model, back }: {model: ChassisDefinition; back: () => void}) {
  const player = usePlayerProfile(), session = useProfileSession(), runtime = useGameRuntime(), t = useTranslation();
  const p = player?.progression ?? emptyProgression(), car = active(p, model.id);
  const options = wheelOptions(p, car?.id ?? null);
  const [target, setTarget] = useState<WheelTarget>("both");
  const [rim, setRim] = useState(() => car?.rims?.front ?? car?.rims?.rear ?? rimSelection(options[0].wheel.id));
  const [preview, show] = useState(!car?.rims);
  const [order, review] = useState<string | null>(null), [busy, lock] = useState(false), [error, fail] = useState("");
  const charging = useRef(false);
  const selected = options.find(o => o.wheel.id === rim.id)!;
  const { wheel, owned, front, rear } = selected;
  const look = appearance(car);
  const draft = selectRims(car?.rims,target,rim);
  const axles = target === "both" ? ["front","rear"] as const : [target] as const;
  const equipped = axles.every(a => {
    const actual = car?.rims?.[a];
    return actual?.id === rim.id && actual.finish === rim.finish && actual.size === rim.size;
  });
  const select = (next: Rim) => { setRim(next); show(true); };
  const edit = (next: Rim | null) => {
    if (!car) return;
    try {
      runtime.updateGarage(equipRims(p,car,target,next));
      show(false);
    } catch (e) { fail((e as Error).message); }
  };
  const buy = async () => {
    if (!order || charging.current || !player || !car || owned) return;
    charging.current = true;
    lock(true);
    try {
      await session.transact({ id:order, kind:"partPurchase", reference:wheel.id, amount:wheel.price });
      review(null);
    } catch (e) { fail((e as Error).message); }
    finally { charging.current = false; lock(false); }
  };
  const position = front && rear ? "Both" : front ? "Front" : rear ? "Rear" : null;
  return (
    <main id="main-content" className="game-screen shop-floor rim-shop">
      <Bay id={model.id} look={preview ? {...look, rims:draft} : look} showroom>
        <div className="rim-caption">
          <small>{t("Cosmetics")} / {t("Wheels")}</small>
          <h2>{model.name}</h2>
        </div>
        <button className="rim-preview" aria-pressed={preview} onClick={()=>show(!preview)}>
          {t(preview ? "Preview" : "Current")}
        </button>
        <Detail rim={rim}/>
        <div className="rim-legend">
          {(["front","rear"] as const).map(a => {
            const fit = car?.rims?.[a];
            return <span key={a}>{t(targetNames[a])} <b>{fit ? fit.id.slice(-2)+" · "+t(finishName(fit.finish)) : t("Stock")}</b></span>;
          })}
        </div>
      </Bay>
      <section className="panel rim-panel" aria-label={t("Wheels")}>
        <div className="rim-heading">
          <button onClick={back} aria-label={t("Cosmetics")}><Icon name="back"/></button>
          <h2>{t("Wheels")}</h2>
          <small>{options.filter(o=>o.owned).length}/{options.length} {t("Owned")}</small>
        </div>
        <div className="rim-grid">
          {options.map(o=>{
            const name = t("Wheel")+" "+o.wheel.id.slice(-2);
            return <button key={o.wheel.id} aria-pressed={wheel.id===o.wheel.id} aria-label={name}
              onClick={()=>select(rimSelection(o.wheel.id,undefined,rim.size))}>
              <span style={{backgroundImage:"url(/assets/wheels/"+o.wheel.thumbnail+".png)"}}/>
              {o.owned && <b aria-hidden="true">{o.front && o.rear ? "F+R" : o.front ? "F" : o.rear ? "R" : "✓"}</b>}
            </button>;
          })}
        </div>
        <div className="rim-info" aria-live="polite">
          <strong>{t(finishName(rim.finish))}</strong>
          <small>{position ? t("Equipped")+" · "+t(position) : owned ? t("Owned") : <Money credits={wheel.price}/>}</small>
        </div>
        <div className="rim-tones" role="group" aria-label={t("Finish")}>
          {wheelFinishIds.map(id=>{
            const colors = palette(id);
            const label = t(finishName(id));
            return <button key={id} title={label} aria-label={label} aria-pressed={id===rim.finish}
              onClick={()=>select({...rim,finish:id})}>
              <i style={{background:"linear-gradient(135deg,"+hex(colors[6])+" 0 25%,"+hex(colors[4])+" 25% 72%,"+hex(colors[2])+" 72%)"}}/>
            </button>;
          })}
        </div>
        <div className="rim-target" role="group" aria-label={t("Axles")}>
          {(["front","rear","both"] as const).map(a=>
            <button key={a} aria-pressed={target===a} onClick={()=>{
              setTarget(a);
              select((!preview && a!=="both" && car?.rims?.[a]) || rim);
            }}>{t(targetNames[a])}</button>)}
          <button aria-pressed={rim.size==="plus"} title={t("Enlarge rim")} aria-label={t("Enlarge rim")}
            onClick={()=>select({...rim,size:rim.size==="plus" ? "standard" : "plus"})}>{t("Size")} +</button>
        </div>
        <div className="rim-actions">
          <button disabled={!axles.some(a=>car?.rims?.[a]) || busy} onClick={()=>edit(null)}>{t("Reset to stock")}</button>
          {!player ? <Link className="button primary" href="/profile">{t("Create profile")}</Link> :
            !car ? <Link className="button primary" href="/shop?tab=cars">{t("Select car")}</Link> :
            owned ? <button className="primary" disabled={busy || equipped} onClick={()=>edit(rim)}>{t(equipped?"Equipped":"Equip")}</button> :
            <button className="primary" disabled={busy} onClick={()=>review(crypto.randomUUID())}>{t("Buy")} <Money credits={wheel.price}/></button>}
        </div>
      </section>
      <nav className="work-links">
        <Link href="/garage?tab=appearance" className="button">{t("Garage")}</Link>
        <Link href={p.bracket ? "/garage?tab=events" : "/play"} className="button">{t(p.bracket ? "Cup" : "Race")}</Link>
      </nav>
      {(order || error) && <PixelDialog title={t("Wheel")+" "+wheel.id.slice(-2)} close={()=>{
        if (!charging.current) { review(null); fail(""); }
      }}>
        {order && <>
          <p>{t("Includes all finishes for every car in this profile.")}</p>
          <div className="row">{t("Wallet")} <Money credits={player?.credits ?? 0}/></div>
          {(player?.credits ?? 0)<wheel.price && <p role="alert">{t("Insufficient credits")}</p>}
          <button className="primary" disabled={busy || (player?.credits ?? 0)<wheel.price} onClick={()=>void buy()}>
            {t("Confirm")} <Money credits={wheel.price}/>
          </button>
        </>}
        {error && <p role="alert">{t(error)}</p>}
      </PixelDialog>}
    </main>
  );
}
