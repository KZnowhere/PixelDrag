"use client";

import { useSyncExternalStore } from "react";
import { actions, actionLabels, allowedCodes, defaultBindings, keyLabel } from "../../application/input/bindings";
import { useGameRuntime } from "../GameProvider";
import { useTranslation } from "../settings/useSettings";

export function KeybindingEditor() {
  const t = useTranslation();
  const { input } = useGameRuntime();
  const { bindings } = useSyncExternalStore(input.subscribe, input.getSnapshot, input.getSnapshot);
  return (
    <section className="screen-panel" aria-labelledby="keybinding-title">
      <h2 id="keybinding-title">{t("Keyboard bindings")}</h2>
      <p className="muted">{t("Choose a distinct physical key for each control. Changes apply immediately and autosave locally when storage is available.")}</p>
      <div className="binding-grid">
        {actions.map(action => (
          <label key={action}>
            <span>{t(actionLabels[action])}</span>
            <select aria-label={t(actionLabels[action])} value={bindings[action]} onChange={event => {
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
      <button type="button" onClick={() => input.setBindings(defaultBindings)}>{t("Restore default bindings")}</button>
    </section>
  );
}
