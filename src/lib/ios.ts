/** Where the Share button is: "bottom" (Safari up to iOS 18), "more" (Safari on iOS 26 and later: bottom corner, behind •••),
 *  "top" (iPad), "other" (Chrome, Edge… on iPhone: it varies) or "inapp" (Facebook, Instagram…: cannot install). */
export type IosPlace = "bottom" | "more" | "top" | "other" | "inapp";

export function iosPlace(ua: string, touchPoints: number): IosPlace | null {
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1); // iPads report themselves as a Mac
  if (!ipad && !/iPhone|iPod/.test(ua)) return null;
  if (/CriOS|EdgiOS|FxiOS|OPiOS|OPT\//.test(ua)) return "other";
  if (/FBAN|FBAV|Instagram|Line\/|TikTok|musical_ly|Snapchat|LinkedInApp/.test(ua) || !/Safari\//.test(ua)) return "inapp";
  if (ipad) return "top";
  return Number(ua.match(/Version\/(\d+)/)?.[1] ?? 0) >= 26 ? "more" : "bottom"; // iOS 26 still says "OS 18" in its name; Version is right
}
