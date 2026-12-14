import { actions, defaultBindings, validateBindings, type InputAction, type KeyBindings } from "./bindings";

export type ShiftCommand = "shiftUp" | "shiftDown";
export type HeldActions = Readonly<Record<InputAction, boolean>>;
export interface InputSnapshot {
  readonly held: HeldActions;
  readonly auxiliary?:boolean;
  readonly bindings: KeyBindings;
}
export interface InputFrame {
  readonly throttle: number;
  readonly brake: number;
  readonly clutch: number;
  readonly shifts: readonly ShiftCommand[];
}

const MAX_QUEUED_SHIFTS = 64;
const emptyHeld = (): HeldActions =>
  Object.freeze({
    throttle: false,
    brake: false,
    clutch: false,
    shiftUp: false,
    shiftDown: false,
  });

/** Pure input aggregator. Each physical source owns its own press. */
export function createInputController() {
  const auxiliary=new Set<string>();
  const levels = new Map<string, number>();
  const sources = new Map<string, InputAction>();
  const listeners = new Set<() => void>();
  let pending: ShiftCommand[] = [];
  let snapshot: InputSnapshot = Object.freeze({ held: emptyHeld(), bindings: defaultBindings });

  const publish = (bindings = snapshot.bindings) => {
    const active = new Set(sources.values());
    const held = Object.freeze(
      Object.fromEntries(actions.map((action) => [action, active.has(action)])) as Record<InputAction, boolean>,
    );
    if (!!snapshot.auxiliary===(auxiliary.size>0) && bindings === snapshot.bindings && actions.every((action) => held[action] === snapshot.held[action]))
      return;
    snapshot = Object.freeze({ held, bindings,...(auxiliary.size?{auxiliary:true}:{}) });
    for (const listener of [...listeners]) listener();
  };
  const press = (source: string, action: InputAction) => {
    if (sources.has(source)) return;
    const wasHeld = snapshot.held[action];
    sources.set(source, action);
    if (!wasHeld && (action === "shiftUp" || action === "shiftDown") && pending.length < MAX_QUEUED_SHIFTS) {
      pending.push(action);
    }
    publish();
  };
  const release = (source: string) => {
    levels.delete(source);
    if (sources.delete(source)||auxiliary.delete(source)) publish();
  };
  const clear = () => {
    auxiliary.clear();
    sources.clear();
    levels.clear();
    pending = [];
    publish();
  };
  return {
    getSnapshot: () => snapshot,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    press,
    auxiliary:(source:string)=>{auxiliary.add(source);publish()},
    release,
    clear,
    analog: (source: string, action: "throttle" | "clutch" | "brake", value: number) => {
      if (!Number.isFinite(value) || value <= 0) {
        release(source);
        return;
      }
      levels.set(source, Math.min(1, value));
      press(source, action);
    },
    keyDown: (code: string, repeat = false): boolean => {
      if(code==="ShiftLeft"){auxiliary.add("key:"+code);publish();return true}
      const action = actions.find((action) => snapshot.bindings[action] === code);
      if (!action) return false;
      if (!repeat) press("key:" + code, action);
      return true;
    },
    keyUp: (code: string) => release("key:" + code),
    setBindings: (bindings: KeyBindings) => {
      validateBindings(bindings);
      auxiliary.clear();
      sources.clear();
      levels.clear();
      pending = [];
      publish(Object.freeze({ ...bindings }));
    },
    consumeFrame: (): InputFrame => {
      const amount = (action: InputAction) => {
        if (!snapshot.held[action]) return 0;
        let value = 0;
        for (const [source, held] of sources)
          if (held === action) value = Math.max(value, levels.get(source) ?? 1);
        return value;
      };
      const shifts = Object.freeze(pending);
      pending = [];
      return Object.freeze({
        throttle: amount("throttle"),
        brake: amount("brake"),
        clutch: amount("clutch"),
        shifts,
      });
    },
  };
}
export type InputController = ReturnType<typeof createInputController>;
