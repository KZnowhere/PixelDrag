"use client";

import { useSyncExternalStore } from "react";
import { actions, actionLabels, allowedCodes, defaultBindings, keyLabel } from "../../application/input/bindings";
import { useGameRuntime } from "../GameProvider";

export function KeybindingEditor() {
  const { input } = useGameRuntime();
  const { bindings } = useSyncExternalStore(input.subscribe, input.getSnapshot, input.getSnapshot);
  return (
    <section className="screen-panel" aria-labelledby="keybinding-title">
      <h2 id="keybinding-title">Keyboard bindings</h2>
      <p className="muted">Choose a distinct physical key for each control. Changes apply immediately for this session. Permanent save arrives in F06/F07.</p>
      <div className="binding-grid">
        {actions.map(action => (
          <label key={action}>
            <span>{actionLabels[action]}</span>
            <select value={bindings[action]} onChange={event => {
              input.setBindings({ ...bindings, [action]: event.target.value });
            }}>
              {allowedCodes.map(code => (
                <option key={code} value={code}
                  disabled={actions.some(other => other !== action && bindings[other] === code)}>
                  {keyLabel(code)}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <button type="button" onClick={() => input.setBindings(defaultBindings)}>Restore default bindings</button>
    </section>
  );
}
