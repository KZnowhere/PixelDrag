import type { GameState } from "../../application/runtime";
import { treeLights } from "../../domain/burnout/tree";
export type RaceCue="pre-stage"|"staged"|"amber"|"green"|"red"|"finish"|"win"|"loss";
type CueState=Pick<GameState,"status"|"tree"|"staging"|"race"|"aiMatch">;
/** One authoritative event per state transition, not one cue per rendered frame.
 * A match result takes precedence over a finish on the same tick. */
export function raceCue(current:CueState,previous:CueState|undefined):RaceCue|null{
 if(!previous)return null;
 if(current.aiMatch?.phase==="complete"&&previous.aiMatch?.phase!=="complete")return current.aiMatch.outcome==="player"?"win":"loss";
 if(current.race.phase==="finished"&&previous.race.phase!=="finished")return "finish";
 const lights=treeLights(current.tree),was=treeLights(previous.tree);
 // A false start can pause the runtime in the same authoritative tick.
 if(lights.red&&!was.red&&previous.status==="running")return "red";
 if(current.status!=="running")return null;
 if(lights.green&&!was.green)return "green";
 if(lights.amber.some((a,i)=>a&&!was.amber[i]))return "amber";
 if(current.staging.phase!==previous.staging.phase){
  if(current.staging.phase==="pre-stage")return "pre-stage";
  if(current.staging.phase==="staged")return "staged";
 }
 return null;
}
export const raceCueSounds:Readonly<Record<RaceCue,{notes:readonly number[];duration:number;spacing:number;gain:number}>>={
 "pre-stage":{notes:[390],duration:.07,spacing:0,gain:.023},
 staged:{notes:[520],duration:.09,spacing:0,gain:.028},
 amber:{notes:[495],duration:.15,spacing:0,gain:.04},
 green:{notes:[980],duration:.32,spacing:0,gain:.04},
 red:{notes:[95],duration:.34,spacing:0,gain:.04},
 finish:{notes:[440,660,880],duration:.25,spacing:.1,gain:.045},
 win:{notes:[523,659,784,1047],duration:.25,spacing:.1,gain:.045},
 loss:{notes:[392,349,261],duration:.25,spacing:.1,gain:.045}
};
