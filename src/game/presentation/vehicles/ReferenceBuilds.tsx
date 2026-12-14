"use client";
import { useState } from "react";
import Link from "next/link";
import { kairoBuilds, planKairoBuild } from "../../domain/vehicles/kairoBuilds";
import { kairoId } from "../../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { parts } from "../../domain/store";
import { useGameRuntime } from "../GameProvider";
import { useProfileSession } from "../save/SaveProvider";
import { Money, Pager, PixelDialog } from "../ui/Pixel";

interface Props {
  plan: ReturnType<typeof planKairoBuild>;
  index: number;
  select: (i: number) => void;
  credits?: number;
  done: () => void;
}

export function ReferenceBuilds({ plan, index, select, credits, done }: Props) {
  const session = useProfileSession(), runtime = useGameRuntime();
  const [review, show] = useState(false), [busy, lock] = useState(false);
  const [error, fail] = useState(""), [page, flip] = useState(0);
  const recipe = kairoBuilds[index];
  const { cost, setup, dynoRun, missing, service } = plan;
  const item = parts.find(t => t.id === recipe.items[page]);
  const confirm = async () => {
    if (busy || credits === undefined || cost > credits) return;
    lock(true);
    try {
      if (cost === 0) runtime.updateGarage(plan.next);
      else await session.transact(
        { id: crypto.randomUUID(), kind: "service", reference: plan.car.id, amount: cost },
        garage => {
          const current = planKairoBuild(garage, plan.car.id, recipe);
          if (current.cost !== cost) throw Error("Parts changed. Review this build again.");
          return current.next;
        },
      );
      done();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      lock(false);
    }
  };
  return <>
    <Pager label="build" index={index} count={kairoBuilds.length} change={select}>
      <select aria-label="Reference build" value={index} onChange={e => select(+e.target.value)}>
        {kairoBuilds.map((b, i) => <option key={b.name} value={i}>{b.name}</option>)}
      </select>
    </Pager>
    <div className="specs">
      <h3>RWD · {setup.powertrain.transmission.name}</h3>
      <small>{setup.rearTire.compound} rear · {recipe.tune.height ?? 0} mm · {recipe.items.length} parts</small>
      <div className="row">
        <strong>{dynoRun.hp} HP</strong><strong>{dynoRun.torque} Nm</strong>
        <strong>{setup.powertrain.massKg} kg</strong>
      </div>
    </div>
    {credits === undefined ? <Link className="button" href={"/shop?tab=cars&id=" + kairoId}>Dealership</Link> :
      <button className="primary" onClick={() => { flip(0); fail(""); show(true); }}>
        Review build <Money credits={cost} />
      </button>}
    {review && credits !== undefined && (
      <PixelDialog title={recipe.name} close={() => { if (!busy) show(false); }}>
        <small className="build-note">Replace powertrain, parts, tune and style. Removed parts stay in inventory.</small>
        {item && <Pager label="part" count={recipe.items.length} index={page} change={flip}>
          <small>{item.name} · {missing.includes(item) ? <Money credits={item.price} /> : "Owned"}</small>
        </Pager>}
        <small>New parts ×{missing.length} <Money credits={cost - service} /> · Fitting <Money credits={service} /></small>
        {credits < cost && <small role="alert">Need <Money credits={cost - credits} /> more</small>}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy || credits < cost} onClick={() => void confirm()}>
          Confirm <Money credits={cost} />
        </button>
      </PixelDialog>
    )}
  </>;
}
