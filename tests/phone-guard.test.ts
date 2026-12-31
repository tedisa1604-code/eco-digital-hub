/** Phone numbers in chat: what must be stopped, and ordinary messages that must go through. */
import { describe, it, expect } from "vitest";
import { completesPhone, containsPhone, phoneInFileName } from "../src/lib/phone-guard";

describe("phone numbers are found", () => {
  it.each([
    "0911223344", "Call 0911 22 33 44 please", "09-11-22-33-44", "0911.223.344", "09 1122 3344", "0 9 1 1 2 2 3 3 4 4", "+251911223344", "+251 911 223 344",
    "+251 (0) 911 22 33 44", "00251911223344", "251911223344", "251-911-223344", "my number is 911223344", "911 22 33 44", "0712345678", "0114 67 12 34",
    "O911223344", "0911_22_33_44", "0911*22*33*44", "09/11/22/33/44", "0,9,1,1,2,2,3,3,4,4", "ስልኬ 0911223344 ነው", "٠٩١١٢٢٣٣٤٤", "०९११२२३३४४", "０９１１２２３３４４",
    "0️⃣9️⃣1️⃣1️⃣2️⃣2️⃣3️⃣3️⃣4️⃣4️⃣", "09\u200b11\u200b22\u200b33\u200b44", "zero nine one one two two three three four four", "zero nine double one 22 33 44",
    "ዜሮ ዘጠኝ አንድ አንድ ሁለት ሁለት ሶስት ሶስት አራት አራት", "https://wa.me/251911223344", "wa.me/14155550132", "tel:+251911223344", "+1 415 555 0132", "(415) 555-0132", "415-555-0132",
    "+44 7911 123456", "+971501234567", "254712345678", "whatsapp 4155550132", "Telegram: 12345678", "I can start in 2 days 0911223344 thanks", "price 5000, 0911223344",
    "0911223344 2 days", "09:11:22:33:44", "0911\n223344",
  ])("%s", (m) => expect(containsPhone(m)).toBe(true));
});

describe("ordinary messages go through", () => {
  it.each([
    "Hello, are you available next week?", "My price is 50,000 ETB", "Budget 1,200,000.50 ETB", "912,345,678 rows", "ETB 1500000", "15000 to 25000 birr", "500 1000 1500",
    "700 800 900", "750 000 000", "Deadline 2026-12-31 at 10:48", "31/12/2026 10:48", "05.09.2026 - 07.10.2026", "2024 2025 2026", "From 09:00 to 17:30", "Between 01/09/2026 and 05/10/2026",
    "1, 2, 3, 4, 5, 6, 7", "Order 1234567890", "CBE account 1000123456789", "Invoice INV-2026-000123", "1920x1080 and 3840 2160", "0.25 1000 500", "Version 1.20.300.4000",
    "https://drive.google.com/file/d/1a2b3c4d5e6f7890123456789/view", "https://www.figma.com/file/98765432101234", "https://t.me/ecodigitalhub", "https://zoom.us/j/98765432101",
    "Bot token 123456789:AAabcdefghijklmnopqrstuvwxyz0123456789", "9f1b2c3d-1234-5678-9012-345678901234", "I need one logo and two banners, three days", "10 20 30 40 50",
    "Telegram bot for 25000 birr", "I will build the phone app in 30 days for 45000", "900000000 birr", "$2,500.00", "#0911ff", "Section 7: 100-200-3000", "02/2019 - 2021 Editor", "09/2018 – 05/2021", "03.2019-04.2022, 07.2022-01.2024", "2015-2018, 2019 - 2022", "Grade 12, 2009 E.C., GPA 3.85", "",
  ])("%s", (m) => expect(containsPhone(m)).toBe(false));
});

describe("numbers cut into pieces and file names", () => {
  it("joins the sender's recent messages", () => {
    expect(completesPhone(["0911"], "223344")).toBe(true);
    expect(completesPhone(["hi", "09", "11 22"], "33 44")).toBe(true);
    expect(completesPhone(["zero nine one one"], "two two three three four four")).toBe(true);
    expect(completesPhone(["I can do it for 5000"], "in 10 days")).toBe(false);
    expect(completesPhone(["0911223344"], "ok 5000")).toBe(false);
  });
  it("checks file names but lets camera names pass", () => {
    expect(phoneInFileName("0911223344.pdf")).toBe(true);
    for (const n of ["IMG_20261231_104800.jpg", "signal-2026-09-12-091122_002.jpg", "Screenshot 2026-09-11 at 09.11.22.png", "cv.pdf"]) expect(phoneInFileName(n), n).toBe(false);
  });
});
