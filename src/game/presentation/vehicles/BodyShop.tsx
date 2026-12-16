"use client";

import Link from "next/link";
import { memo, useLayoutEffect, useRef, useState } from "react";
import { bodyCatalog, bodySlots, factoryBody, materials, option, sections, slots,
  type BodySlot, type BodyVariant, type Label } from "../../domain/body/catalog";
import { resolveBody } from "../../domain/body/fitment";
import { emptyProgression, type OwnedVehicle } from "../../domain/progression";
import { appearance, equipBody, previewBody, restoreFactoryAppearance } from "../../domain/store";
import type { ChassisDefinition } from "../../domain/vehicles/definitions";
import { active } from "../../domain/workshop";
import { useGameRuntime } from "../GameProvider";
import { usePlayerProfile } from "../profile/usePlayerProfile";
import { useProfileSession } from "../save/SaveProvider";
import { useSettings, useTranslation } from "../settings/useSettings";
import { Icon, Money, PixelDialog } from "../ui/Pixel";
import { showcase } from "../art/car";
import { inspectPart } from "../art/body/inspection";
import { manifests } from "../art/manifest";
import { Bay } from "./Bay";

// Keep inspection rasters local to the open slot. No image URL or full-build cache.
const Crop = memo(function Crop({car, item}:{car?: OwnedVehicle; item:BodyVariant}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(()=>{
    const m=manifests[item.vehicleId];
    const draft=car ? appearance(previewBody(car,item.id)) : {body:{[item.slot]:item.code}};
    const mount=resolveBody(draft).blocked[item.slot];
    const look=mount?{...draft,body:{...draft.body,[mount]:factoryBody[mount]}}:draft;
    const p=ref.current!.getContext("2d")!;
    p.clearRect(0,0,210,108);
    inspectPart(p,showcase(m,look,false,3,"showroom"),m,look,item,0,0,210,108);
  },[car,item]);
  return <canvas ref={ref} width="210" height="108" aria-hidden="true"/>;
});

type Props={ model:ChassisDefinition; inventory:boolean; back:()=>void; wheels:()=>void };
export function BodyShop({model,inventory,back,wheels}: Props) {
  const session=useProfileSession(), player=usePlayerProfile(), runtime=useGameRuntime();
  const t=useTranslation(), lang=useSettings().language==="th"?1:0;
  const name=(pair:Label)=>pair[lang];
  const p=player?.progression??emptyProgression(), car=active(p,model.id);
  const current=appearance(car), fitted=resolveBody(current);
  const paid=new Set(p.parts.map(row=>row.partId));
  const has=(v:BodyVariant)=>!v.price || paid.has(v.id);
  const [filter,setFilter]=useState(inventory?"owned":"all");
  const [slot,choose]=useState<BodySlot>(()=>inventory?bodyCatalog.find(v=>v.price && has(v))?.slot??"frontBumper":"frontBumper");
  const [selection,select]=useState<string>(), [preview,compare]=useState(false);
  const [order,review]=useState<{id:string; item:BodyVariant}|null>(null);
  const [busy,lock]=useState(false), [error,fail]=useState("");
  const inFlight=useRef(false);
  const selected=(key:BodySlot)=>option(key,fitted.selected[key]);
  const available=bodySlots.filter(key=>filter!=="compatible"||!fitted.blocked[key]);
  const key=available.includes(slot)?slot:available[0];
  const section=slots[key].section;
  const choices=bodyCatalog.filter(v=>v.slot===key && (filter!=="owned"||has(v)));
  const item=choices.find(v=>v.id===selection)??selected(key);
  const blocked=fitted.blocked[key];
  const conflict=!!blocked && item.state==="fitted";
  const equipped=fitted.selected[key]===item.code;
  const draft=car?appearance(previewBody(car,item.id)):{body:{[key]:item.code}};
  const after=resolveBody(draft);
  const hidden=bodySlots.filter(k=>after.blocked[k]===key && !fitted.blocked[k] &&
    !["none","removed"].includes(after.selected[k]));
  const cancel=()=>{select(undefined);compare(false);};
  const move=(next:BodySlot)=>{choose(next);cancel();};
  function install(next?:BodyVariant) {
    if(!car) return;
    try {
      runtime.updateGarage(next?equipBody(p,car,next.id):restoreFactoryAppearance(p,car));
      cancel();
    } catch (e) { fail((e as Error).message); }
  }
  async function buy() {
    if (!order || inFlight.current || !player || !car || has(item) || item.id!==order.item.id || conflict) return;
    inFlight.current=true;
    lock(true);
    try {
      await session.transact({id:order.id,kind:"partPurchase",reference:item.id,amount:item.price});
      review(null);
    } catch(e) { fail((e as Error).message); }
    finally {inFlight.current=false;lock(false);}
  }
  const status=(v:BodyVariant)=>selected(key).id===v.id
    ? blocked?t("Hidden"):t("Installed")
    : v.price?has(v)?t("Owned"):v.price.toLocaleString("en-US"):t("Free");
  return <main id="main-content" className="game-screen shop-floor rim-shop body-shop">
    <Bay id={model.id} look={preview && !conflict?draft:current} showroom>
      <div className="rim-caption">
        <small>{t("Cosmetics")} / KD300</small>
        <h2>{name(slots[key].label)}</h2>
      </div>
      <button className="rim-preview" aria-pressed={preview} disabled={!!blocked || !selection}
        onClick={()=>compare(!preview)}>{t(preview?"Preview":"Current")}</button>
      <div className="rim-legend">
        <span>{t("Current")} <b>{name(selected(key).label)}</b></span>
        <span>{t("Preview")} <b>{name(item.label)}</b></span>
      </div>
    </Bay>
    <section className="panel rim-panel body-panel" aria-label={t("Body parts")}>
      <div className="rim-heading">
        <button aria-label={t(inventory?"Inventory":"Cosmetics")} onClick={back}><Icon name="back"/></button>
        <h2>{t("Body parts")}</h2>
        <select aria-label={t("Filter parts")} value={filter} onChange={e=>{setFilter(e.target.value);cancel();}}>
          <option value="all">{t("All")}</option><option value="compatible">{t("Compatible")}</option>
          <option value="owned">{t("Owned")}</option>
        </select>
      </div>
      <div className="body-selects">
        <select aria-label={t("Body category")} value={section} onChange={e=>{
          if(e.target.value==="wheels") wheels();
          else move(available.find(k=>slots[k].section===e.target.value)!);
        }}>
          {Object.entries(sections).map(([s,label])=>
            <option key={s} value={s} disabled={!available.some(k=>slots[k].section===s)}>{name(label)}</option>)}
          <option value="wheels">{t("Wheels")}</option>
        </select>
        <select aria-label={t("Mount")} value={key} onChange={e=>move(e.target.value as BodySlot)}>
          {available.filter(k=>slots[k].section===section).map(k=>
            <option key={k} value={k}>{name(slots[k].label)}{inventory && bodyCatalog.some(v=>v.slot===k && v.price && has(v))?" ✓":""}{fitted.blocked[k]?" ⊘":""}</option>)}
        </select>
      </div>
      <div className="body-grid" data-count={choices.length}>
        {choices.map(v=><button key={v.id} aria-label={name(v.label)} title={name(v.label)+" · "+name(materials[v.material])}
          aria-pressed={v.id===item.id} onClick={()=>{select(v.id);compare(!blocked);}}>
          <Crop car={car} item={v}/>
          <span>{name(v.label)}</span><small>{status(v)}</small>
        </button>)}
      </div>
      <div aria-live="polite" className="body-info">
        <strong>{name(item.label)} <small>{item.price?<Money credits={item.price}/>:t("Free")}</small></strong>
        <span>{name(materials[item.material])} · {t("Cosmetic")}{item.render.pair?" · "+t("Pair"):""}{(has(item) || equipped) && " · "+status(item)}</span>
        {blocked ? <em>{t("Blocked by")} {name(slots[blocked].label)} · {name(selected(blocked).label)}</em>
          : hidden.length ? <em>{t("Hides")} {hidden.map(k=>name(slots[k].label)).join(", ")}</em>
          : <small>{t("Compatible")} · KD300</small>}
      </div>
      <div className="rim-actions">
        <button disabled={busy || !selection} onClick={cancel}>{t("Cancel")}</button>
        {!car?<Link href="/shop?tab=cars" className="button primary">{t("Select car")}</Link>
          :has(item)?<button className="primary" disabled={busy || equipped || conflict}
            onClick={()=>install(item)}>{t(equipped?"Installed":item.state==="removed"?"Remove":"Install")}</button>
          :<button className="primary" disabled={busy || conflict} onClick={()=>review({id:crypto.randomUUID(),item})}>
            {t("Buy")} <Money credits={item.price}/></button>}
      </div>
      <div className="rim-actions body-reset">
        <button disabled={busy || !car || fitted.selected[key]===factoryBody[key]}
          onClick={()=>install(option(key,factoryBody[key]))}>{t("Reset part")}</button>
        <button disabled={busy || !car} onClick={()=>{if(window.confirm(t("Reset appearance and keep all purchases?")))install();}}>
          {t("Restore appearance")}</button>
      </div>
    </section>
    <nav className="work-links">
      <Link className="button" href="/garage?tab=appearance">{t("Garage")}</Link>
      <Link className="button" href={p.bracket?"/garage?tab=events":"/play"}>{t(p.bracket?"Cup":"Race")}</Link>
    </nav>
    {(order||error) && <PixelDialog title={name(item.label)} close={()=>{if(!inFlight.current){review(null);fail("");}}}>
      {order && <>
        <p>KD300 · {name(item.render.label)} · {name(materials[item.material])}</p>
        <p>{t("Cosmetic")}{item.render.pair?" · "+t("Pair"):""}</p>
        <div className="row">{t("Wallet")} <Money credits={player?.credits??0}/></div>
        {(player?.credits??0)<item.price && <p role="alert">{t("Insufficient credits")}</p>}
        <button className="primary" disabled={busy||(player?.credits??0)<item.price} onClick={()=>void buy()}>
          {t("Confirm")} <Money credits={item.price}/>
        </button>
      </>}
      {error && <p role="alert">{t(error)}</p>}
    </PixelDialog>}
  </main>;
}
