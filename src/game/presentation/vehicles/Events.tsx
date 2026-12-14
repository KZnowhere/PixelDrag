"use client";
import {useState} from "react";
import Link from "next/link";
import {Bay} from "./Bay";
import {active} from "../../domain/workshop";
import {appearance} from "../../domain/store";
import {rating} from "../../domain/performance";
import {cups,cupById,advanceCup,qualifies,rounds} from "../../domain/cup";
import {vehicleRegistry as registry} from "../../domain/vehicles/catalog";
import {useGameRuntime} from "../GameProvider";
import {usePlayerProfile} from "../profile/usePlayerProfile";
import {useProfileSession} from "../save/SaveProvider";
import {enterCup} from "../../application/bracket";
import {Money,Pager,PixelDialog,Tabs} from "../ui/Pixel";

export function Events(){
 const player=usePlayerProfile(), session=useProfileSession(),runtime=useGameRuntime();
 const p=player?.progression,b=p?.bracket,car=active(p);
 const [index,choose]=useState(0),[busy,lock]=useState(false),[error,fail]=useState(""),[confirm,ask]=useState(false);
 const [tab,setTab]=useState<"Cups"|"History">("Cups");
 const cup=b?cupById(b.cup):cups[index%cups.length],history=p?.cupHistory??[],entry=history[index%history.length];
 const id=car?.configuration.vehicleId??runtime.getSnapshot().selectedVehicleId;
 const pi=rating(id,p);
 const valid=!!car&&qualifies(cup,id,p);
 async function enter(){
  if(!p||busy)return;
  lock(true);
  try{
   if(b){runtime.updateGarage(advanceCup(p,false));return}
   const key=crypto.randomUUID(),seed=crypto.getRandomValues(new Uint32Array(1))[0];
   await session.transact({id:key,reference:cup.id,kind:"service",amount:cup.fee},garage=>enterCup(garage,cup,key,seed));
   choose(0);
  }catch(e){fail((e as Error).message)}finally{lock(false);ask(false)}
 }
 return <main id="main-content" className="game-screen shop-floor">
  <Bay id={id} look={appearance(car)}><div className="nameplate"><small>{pi.grade} {pi.points} · {b?"LOCKED":car?"OWNED":"TEST CAR"}</small><h2>{registry.getVehicle(id).name}</h2></div></Bay>
  <section className="panel fitting events">
   {b?<><small>8 CAR KNOCKOUT · {rounds[b.round]}</small><h2>{cup.name}</h2>
    <div className="bracket">{b.opponents.map((o,i)=><div key={o.seed} aria-current={i===b.round}><span>{i<b.round?"✓ ":i===b.round?"▶ ":""}{rounds[i]}</span> <strong>{registry.getVehicle(o.vehicle).name}</strong></div>)}</div>
    <Link href="/play?mode=cup" className="button primary" onClick={()=>runtime.reset()}>Race · {rounds[b.round]}</Link>
    <button onClick={()=>ask(true)}>Forfeit</button></>:<>
    <Tabs label="Events" items={["Cups","History"] as const} active={tab} select={v=>{setTab(v);choose(0)}}/>
    {tab==="History"?entry?<><Pager index={index} count={history.length} label="result" change={choose}><h3>{cupById(entry.cup).name}</h3></Pager><strong>{entry.wins===3?"Champion":entry.wins+" of 3 won"}</strong></>:<p>Finish a cup to record a result.</p>:<>
    <Pager label="cup" index={index} count={cups.length} change={choose}><h3>{cup.name}</h3></Pager>
    <small>8 cars · ¼ mile · {cup.rule}</small>
    <div className="row"><span>Fee <Money credits={cup.fee}/></span><span>Prize <Money credits={cup.prize}/></span></div>
    {!car?<Link href={player?"/shop?tab=cars":"/profile"} className="button">{player?"Buy a car":"Create profile"}</Link>:<button className="primary" disabled={!valid||player!.credits<cup.fee} onClick={()=>ask(true)}>{!valid?"Ineligible build":player!.credits<cup.fee?"Insufficient credits":"Enter cup"}</button>}
    </>}</>}
  </section>
  <nav className="work-links"><Link className="button" href={b?"/":"/garage"}>{b?"Menu":"Garage"}</Link><Link className="button" href="/profile?tab=career">Career</Link></nav>
  {confirm&&<PixelDialog close={()=>ask(false)} title={cup.name}><p>{b?"Leave this bracket and lose the fee?":"Lock the active car for three rounds. No refund on loss or forfeit."}</p><button disabled={busy} onClick={()=>void enter()}>{b?"Confirm forfeit":"Pay "+cup.fee+" credits"}</button></PixelDialog>}
  {error&&<PixelDialog title="Entry" close={()=>fail("")}><p>{error}</p></PixelDialog>}
 </main>;
}
