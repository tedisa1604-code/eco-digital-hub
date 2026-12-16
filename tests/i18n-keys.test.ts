/** Static checks on the translation files: same keys, nothing empty, placeholders intact, no English left in am/ti/om. */
import { describe, it, expect } from "vitest";
import en from "../locales/en.json";
import am from "../locales/am.json";
import ti from "../locales/ti.json";
import om from "../locales/om.json";
import aa from "../locales/aa.json";
import ar from "../locales/ar.json";
import so from "../locales/so.json";

type D = { [k: string]: string | D };
const flat = (d: D, p = "", o: Record<string, string> = {}) => { for (const [k, v] of Object.entries(d)) typeof v === "object" ? flat(v, p + k + ".", o) : (o[p + k] = v); return o; };
const E = flat(en as D);
const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
const ETHIOPIC = /[ሀ-፿]/;
const ARABIC = /[\u0600-\u06FF]/;
// Strings that are legitimately the same in every language (brand, codes, symbols).
const SAME_OK = new Set(["brand.name", "admin.ip", "jobs.band.50plus", "portfolioPage.linkHint", "onboarding.stepOf", "common.perHour", "home.trust3Body", "payouts.m_telebirr", "interviews.eatShort", "share.copied", "labels.clientType.ngo", "labels.role.admin"]);

describe.each([["am", am], ["ti", ti], ["om", om], ["aa", aa], ["ar", ar], ["so", so]] as const)("%s translation", (_l, dict) => {
  const T = flat(dict as D);
  it("has exactly the English keys", () => {
    expect(Object.keys(T).filter((k) => !(k in E))).toEqual([]);
    expect(Object.keys(E).filter((k) => !(k in T))).toEqual([]);
  });
  it("has no empty values and keeps every {placeholder}", () => {
    for (const k of Object.keys(E)) { expect(T[k].trim(), k).not.toBe(""); expect(ph(T[k]), k).toBe(ph(E[k])); }
  });
  it("has no untranslated English", () => {
    // Amharic and Tigrinya must be in Ge'ez script and Arabic in Arabic script; Oromo, Afar and Somali are written in Latin script, so they must simply differ from the English.
    const untranslated = Object.keys(E).filter((k) => !SAME_OK.has(k) && /[a-z]{3,}/i.test(E[k]) && (_l === "om" || _l === "aa" || _l === "so" ? T[k] === E[k] : !(_l === "ar" ? ARABIC : ETHIOPIC).test(T[k])));
    expect(untranslated).toEqual([]);
  });
});
