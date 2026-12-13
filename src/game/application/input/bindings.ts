export const actions = ["throttle", "brake", "clutch", "shiftUp", "shiftDown"] as const;
export type InputAction = typeof actions[number];
export type KeyBindings = Readonly<Record<InputAction, string>>;
export const actionLabels: Readonly<Record<InputAction, string>> = Object.freeze({
  throttle: "Throttle", brake: "Brake", clutch: "Clutch", shiftUp: "Shift up", shiftDown: "Shift down",
});
export const defaultBindings: KeyBindings = Object.freeze({
  throttle: "KeyW", brake: "KeyS", clutch: "Space", shiftUp: "KeyE", shiftDown: "KeyQ",
});
export const allowedCodes = Object.freeze([
  ...Array.from({ length: 26 }, (_, i) => "Key" + String.fromCharCode(65 + i)),
  ...Array.from({ length: 10 }, (_, i) => "Digit" + i),
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space",
]);
export function keyLabel(code: string): string {
  return code.replace(/^Key|^Digit/, "").replace(/^Arrow/, "Arrow ");
}
export function validateBindings(bindings: KeyBindings): void {
  const codes = actions.map(action => bindings[action]);
  if (codes.some(code => !allowedCodes.includes(code)) || new Set(codes).size !== actions.length) {
    throw new RangeError("Bindings must use distinct supported physical keys");
  }
}
