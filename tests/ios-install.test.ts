/** Which install guide an iPhone or iPad visitor gets. */
import { describe, expect, it } from "vitest";
import { iosPlace } from "../src/lib/ios";

const IP = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
describe("iPhone install guide", () => {
  it.each([
    [`${IP} Version/16.6 Mobile/15E148 Safari/604.1`, 5, "bottom"],
    [`${IP} Version/26.1 Mobile/15E148 Safari/604.1`, 5, "more"],
    [`${IP} CriOS/140.0.0.0 Mobile/15E148 Safari/604.1`, 5, "other"],
    [`${IP} Mobile/15E148 [FBAN/FBIOS;FBAV/500.0]`, 5, "inapp"],
    [`${IP} Mobile/15E148`, 5, "inapp"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15", 5, "top"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15", 0, null],
    ["Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36", 5, null],
  ])("%s", (ua, touch, want) => { expect(iosPlace(ua, touch)).toBe(want); });
});
