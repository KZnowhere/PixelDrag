import {describe,expect,it} from "vitest";
import {startTree,stepTree,treeLights,treeSchedules,TREE_STEP_MS,TREE_RESPONSE_TICKS,cancelTree,idleTree} from "./tree";
const at=(ticks:number,mode:"sportsman"|"pro"="sportsman")=>{
  let tree=startTree(mode);
  for(let i=0;i<ticks;i++)tree=stepTree(tree,.7,.7,true);
  return tree;
};
describe("B07 Christmas tree timing",()=>{
  it("Sportsman displays sequential ambers at half-second intervals",()=>{
    expect(treeLights(at(29)).amber).toEqual([false,false,false]);
    expect(treeLights(at(30)).amber).toEqual([true,false,false]);
    expect(treeLights(at(60)).amber).toEqual([false,true,false]);
    expect(treeLights(at(90)).amber).toEqual([false,false,true]);
    expect(treeLights(at(119)).green).toBe(false);
    expect(treeLights(at(120)).green).toBe(true);
  });
  it("Pro displays all ambers for 0.4 s",()=>{
    expect(treeLights(at(30,"pro")).amber).toEqual([true,true,true]);
    expect((treeSchedules.pro.greenTick-30)*TREE_STEP_MS).toBeCloseTo(400);
    expect(treeLights(at(54,"pro")).green).toBe(true);
  });
  it.each(["sportsman","pro"] as const)("measures %s interpolated physical departure before and after green",mode=>{
    const green=treeSchedules[mode].greenTick;
    const early=stepTree(at(green-1,mode),.9,1,true);
    expect(early.phase).toBe("red");
    expect(early.reactionMs).toBeCloseTo(-TREE_STEP_MS/2);
    expect(treeLights(early).red).toBe(true);
    const valid=stepTree(at(green+6,mode),.9,1,true);
    expect(valid.phase).toBe("launched");
    expect(valid.reactionMs).toBeCloseTo(6.5*TREE_STEP_MS);
    expect(stepTree(valid,1,2,true)).toBe(valid);
  });
  it("allows zero reaction at the green boundary",()=>{
    const tree=stepTree(at(120),.95,1,true);
    expect(tree).toMatchObject({phase:"launched",reactionMs:0});
  });
  it("does not count wheelspin or movement inside the beam as departure",()=>{
    const tree=stepTree(at(100),.7,.94,true);
    expect(tree).toMatchObject({phase:"countdown",reactionMs:null});
  });
  it("rejects wrong gear, backing out, invalid positions, timeout and invalid mode",()=>{
    const tree=at(20);
    expect(stepTree(tree,.7,.7,false).reason).toBe("invalidGear");
    expect(stepTree(tree,.7,.5,true).reason).toBe("leftStage");
    expect(stepTree(tree,.7,NaN,true).reason).toBe("leftStage");
    expect(at(120+TREE_RESPONSE_TICKS)).toMatchObject({phase:"cancelled",reason:"timeout",reactionMs:null});
    expect(()=>startTree("bad" as "pro")).toThrow(RangeError);
  });
  it("cancels only active timing and does not fabricate a reaction",()=>{
    expect(cancelTree(at(120),"visibility")).toMatchObject({phase:"cancelled",reactionMs:null,reason:"visibility"});
    expect(cancelTree(idleTree,"pause")).toBe(idleTree);
  });
});
