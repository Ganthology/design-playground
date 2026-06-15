/**
 * A control is declared by the generated design itself (a `controls` array in
 * the component source) and reported out of the sandbox at runtime. The schema
 * is model-authored and therefore untrusted — keep the type permissive and
 * render defensively in the panel.
 */
export type ControlType = 'color' | 'gradient' | 'range' | 'number' | 'select' | 'toggle' | 'text'

/** Anything that survives JSON round-trips (server functions require this). */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }

export type Control = {
  id: string
  label?: string
  type: ControlType | string
  default?: JsonValue
  /** range / number */
  min?: number
  max?: number
  step?: number
  unit?: string
  /** select */
  options?: string[]
}

export type GradientValue = { start: string; stop: string; angle?: number }
export type ConfigValues = Record<string, JsonValue>

/** Build the default value map from a control schema. */
export function controlDefaults(controls: Control[]): ConfigValues {
  const out: ConfigValues = {}
  for (const c of controls ?? []) {
    if (c && typeof c.id === 'string') out[c.id] = c.default ?? null
  }
  return out
}

/**
 * Merge defaults with previously-chosen values: keep a stored value only when
 * the control still exists, otherwise fall back to the new default. Drops stale
 * controls and introduces new ones.
 */
export function reconcileConfig(
  controls: Control[],
  defaults: ConfigValues,
  previous: ConfigValues,
): ConfigValues {
  const merged: ConfigValues = { ...defaults }
  for (const c of controls ?? []) {
    if (c && typeof c.id === 'string' && c.id in previous) merged[c.id] = previous[c.id]
  }
  return merged
}
