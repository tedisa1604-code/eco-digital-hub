export type Dict = { [k: string]: string | Dict };
export type Vars = Record<string, string | number | null | undefined>;
export type TFn = (key: string, vars?: Vars) => string;

export function lookup(dict: Dict | undefined, key: string): string | undefined {
  let cur: string | Dict | undefined = dict;
  for (const part of key.split(".")) {
    if (cur == null || typeof cur === "string") return undefined;
    cur = cur[part];
  }
  return typeof cur === "string" ? cur : undefined;
}

const interpolate = (s: string, vars?: Vars) =>
  vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] == null ? m : String(vars[k]))) : s;

/** Translator for a message set; missing keys fall back to English, then to the key itself. */
export function makeT(messages: Dict, fallback: Dict): TFn {
  return (key, vars) => {
    const hit = lookup(messages, key) ?? lookup(fallback, key);
    if (hit === undefined) {
      if (process.env.NODE_ENV !== "production") console.warn(`[i18n] missing key: ${key}`);
      return key;
    }
    return interpolate(hit, vars);
  };
}

export function translateErrorWith(messages: Dict, message: string): string {
  const v = (messages.errors as Dict | undefined)?.[message];
  return typeof v === "string" ? v : message;
}
