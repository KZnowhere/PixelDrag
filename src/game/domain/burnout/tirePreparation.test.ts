import { describe, expect, it } from "vitest";
import { coldAxle, compounds, contactPatch, gripCoefficient, type Tire } from "../physics/tire";
import { tirePreparation } from "./tirePreparation";
const fixture = (compound: Tire["compound"]): Tire => ({compound,widthMm:235,aspectRatio:.45,rimInches:16,pressureKpa:205});
describe("B05 compound-specific preparation",()=>{
  it.each(Object.keys(compounds) as Tire["compound"][])("derives %s readiness and penalty from real grip model",compound=>{
    const tire=fixture(compound), base=coldAxle(20), optimum=compounds[compound].optimumC;
    const ideal={...base,temperatureC:optimum};
    const cold={...base,temperatureC:optimum-20};
    const hot={...base,temperatureC:optimum+30};
    const worn={...ideal,wear:.5};
    expect(tirePreparation(tire,ideal).status).toBe("optimal");
    expect(tirePreparation(tire,cold).status).toBe("cold");
    expect(tirePreparation(tire,hot).status).toBe("overheated");
    for(const axle of [cold,hot,worn]){
      expect(gripCoefficient(tire,axle,6000)/gripCoefficient(tire,ideal,6000)).toBeCloseTo(tirePreparation(tire,axle).preparationGrip);
      expect(tirePreparation(tire,axle).preparationGrip).toBeLessThan(1);
    }
  });
  it("does not universally reward heating street tires to slick temperature",()=>{
    const axle={...coldAxle(20),temperatureC:83};
    expect(tirePreparation(fixture("street"),axle).status).toBe("overheated");
    expect(tirePreparation(fixture("slick"),axle).status).toBe("optimal");
  });
  it("slip work heats, wears and generates bounded smoke feedback; stationary cooling does not wear",()=>{
    const tire=fixture("slick");
    const cold=coldAxle(20);
    const spin=contactPatch(cold,tire,0,1200,2,5000,0,2000,20,.01).axle;
    expect(spin.slipPowerW).toBeGreaterThan(0);
    expect(spin.temperatureC).toBeGreaterThan(20);
    expect(spin.wear).toBeGreaterThan(0);
    expect(tirePreparation(tire,spin).smokeIntensity).toBeGreaterThan(0);
    expect(tirePreparation(tire,spin).smokeIntensity).toBeLessThanOrEqual(1);
    const rested=contactPatch({...spin,omega:0},tire,0,1200,2,0,0,2000,20,.01).axle;
    expect(rested.temperatureC).toBeLessThan(spin.temperatureC);
    expect(rested.wear).toBe(spin.wear);
    expect(tirePreparation(tire,rested).smokeIntensity).toBe(0);
  });
});
