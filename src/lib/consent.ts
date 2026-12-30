/** Cookie choice. "all": also the optional invite cookie; "essential": only what the site needs to work. */
export const CONSENT_COOKIE = "edh_consent";
export const INVITE_COOKIE = "edh_ref";
export const REF_CODE = /^[A-Za-z0-9]{6,12}$/;
export type Consent = "all" | "essential";
export const isConsent = (v: unknown): v is Consent => v === "all" || v === "essential";
