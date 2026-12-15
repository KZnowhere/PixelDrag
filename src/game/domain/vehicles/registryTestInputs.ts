import { vehicleRegistry } from "./catalog";
import { powertrainLibrary } from "../../content/components/library";
/** Local registry validation inputs. No extra game vehicle is registered. */
export const registryInputs = { vehicles: vehicleRegistry.listVehicles(), ...powertrainLibrary };
export const componentInputs = { vehicles: [], ...powertrainLibrary };
export const releasedChassis = vehicleRegistry.getVehicle("kairo-d300-ec-2026");
