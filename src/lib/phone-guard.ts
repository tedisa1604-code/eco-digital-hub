/**
 * Finds phone numbers in chat messages, including the usual ways of hiding them: spaces, dots, other digit scripts,
 * emoji digits, number words and numbers cut into several messages. Shared by the server (which refuses the message)
 * and the chat box (which warns while typing). Prices, dates, times, links and account numbers must keep working.
 */
const WORDS: Record<string, string> = {};
const add = (digit: number, words: string) => { for (const w of words.split(" ")) WORDS[w] = String(digit); };
// English, Amharic, Tigrinya, Afaan Oromo, Somali, Arabic
add(0, "zero oh ዜሮ ባዶ zeeroo duwwaa eber صفر");
add(1, "one አንድ ሓደ tokko kow hal واحد");
add(2, "two ሁለት ክልተ lama laba اثنان اثنين");
add(3, "three ሶስት ሦስት ሰለስተ sadii saddex ثلاثة ثلاثه");
add(4, "four አራት ኣርባዕተ afur afar أربعة اربعة");
add(5, "five አምስት ሓሙሽተ shan خمسة خمسه");
add(6, "six ስድስት ሽዱሽተ jaha lix ستة سته");
add(7, "seven ሰባት ሸውዓተ torba toddoba سبعة سبعه");
add(8, "eight ስምንት ሸሞንተ saddeet sideed ثمانية ثمانيه");
add(9, "nine ዘጠኝ ትሽዓተ sagal sagaal تسعة تسعه");

/** Words that say "this is my number" when they come just before one. */
const CONTEXT = /(phone|call me|text me|whats\s?app|telegram|viber|\bimo\b|\bcell\b|mobile (?:no|num)|my (?:number|no\b|num\b)|contact me|reach me|ስልክ|ደውል|ደዉል|ዋትሳፕ|ዋትስአፕ|ቴሌግራም|ቁጥሬ|bilbil|هاتف|واتس|اتصل|رقمي|جوال|taleefan|telefoon|telefon)/i;
/** Country codes common among members, for numbers written in full without a "+". */
const COUNTRY = /^(251[1-9]\d{8}|25[02-8][1-9]\d{8}|249[19]\d{8}|291[1-9]\d{6}|9665\d{8}|9715\d{8})$/;
const SEP = "[\\s().\\-_/\\\\*,:;|·•–—~+]";

const digitValue = (c: string) => {
  // Every Unicode digit set is ten consecutive characters, so the value is the distance to the start of its run.
  let cp = c.codePointAt(0)!, n = 0;
  while (n < 9 && /\p{Nd}/u.test(String.fromCodePoint(cp - 1))) { cp--; n++; }
  return String(n);
};

function clean(raw: string) {
  return raw.normalize("NFKC").replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufe0f\u20e3\u00ad\ufeff]/g, "")
    .replace(/[^\x00-\x7f]/gu, (c) => (/\p{Nd}/u.test(c) ? digitValue(c) : c))
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/(?<=\d)[oO](?=[\doO])|(?<![\p{L}\p{N}])[oO](?=[79][\d\s.-])/gu, "0");
}

const STRICT = /(?<!\d)(?:(?:\+|00)?251[79]\d{8}|0[79]\d{8})(?!\d)/;

/** Takes out the things that look like phone numbers and are not. */
function strip(text: string) {
  return text
    .replace(/\b\d{8,10}:[\w-]{30,}/g, " x ") // bot tokens
    .replace(/(?<!\d)(?:19|20)\d\d[-/.]\d{1,2}[-/.]\d{1,2}(?!\d)/g, " x ") // 2026-12-31
    .replace(/(?<![\d:])\d{1,2}:\d{2}(?::\d{2})?(?![\d:])/g, " x ") // 10:48
    .replace(/(?<![\d./-])\d{1,2}([-/.])\d{1,2}\1(?:(?:19|20)\d\d|\d\d)(?![\d]|[-/.]\d)/g, " x ") // 31/12/2026
    .replace(/(?<![\d./-])(?:0?[1-9]|1[0-2])[-/.](?:19|20)\d\d(?!\d|[-/.]\d)/g, " x ") // 02/2019, as in a CV
    .replace(/(?<!\d)(?:19|20)\d\d\s*-\s*(?:19|20)\d\d(?!\d|-\d)/g, " x ") // 2019 - 2022
    .replace(/(?<![\d,.])[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?(?![\d,])/g, " x ") // 1,200,000.50
    .replace(/(?<![\d.])\d+\.\d{1,2}(?![\d.])/g, " x "); // 0.25
}

function looksLikePhone(groups: string[], seps: string[], before: string) {
  const d = groups.join("");
  if (d.length < 7 || d.length > 17) return false;
  const plus = /(?:^|[^\d])\+\s?\(?$/.test(before), one = groups.length === 1;
  const shape = groups.map((g) => g.length).join();
  if (/^(00)?2510?[79]\d{8}$/.test(d) || /^0[1-9]\d{8,9}$/.test(d)) return true;
  if (plus && d.length >= 9 && d.length <= 15) return true;
  if (/^00[1-9]\d{8,13}$/.test(d) || COUNTRY.test(d)) return true;
  // Ethiopian mobile without its 0: 911223344, 911 223 344, 911 22 33 44, 91 122 3344 or digit by digit, but not 700 800 900.
  if (/^[79]\d{8}$/.test(d) && (one || ["3,3,3", "3,2,2,2", "2,3,4", "3,6", "1,1,1,1,1,1,1,1,1"].includes(shape)) && (one ? !/0000$/.test(d) : !groups.every((g) => /[05]$/.test(g)))) return true;
  // (415) 555-0132
  if (shape === "3,3,4" && /^[2-9]/.test(d) && seps.every((s) => /[-.)]/.test(s))) return true;
  return d.length <= 13 && !/0000$/.test(d) && CONTEXT.test(before.slice(-30));
}

function scan(text: string) {
  const s = strip(text);
  const runs = new RegExp(`\\d+(?:${SEP}{1,4}\\d+)*`, "g");
  for (const run of s.matchAll(runs)) {
    const parts = [...run[0].matchAll(/\d+/g)];
    for (let i = 0; i < parts.length; i++) {
      const before = s.slice(0, run.index + parts[i].index);
      const groups: string[] = [], seps: string[] = [];
      let len = 0;
      for (let j = i; j < parts.length && len <= 17; j++) {
        if (j > i) seps.push(run[0].slice(parts[j - 1].index + parts[j - 1][0].length, parts[j].index));
        groups.push(parts[j][0]); len += parts[j][0].length;
        if (looksLikePhone(groups, seps, before)) return true;
      }
    }
  }
  return false;
}

/** "zero nine double one" → "0 9 1 1". */
const spellOut = (t: string) => t
  .replace(/\p{L}+/gu, (w) => WORDS[w.toLowerCase()] ?? w)
  .replace(/\b(double|triple)\s+(\d)(?!\d)/gi, (_m, k: string, d: string) => Array(k.toLowerCase() === "double" ? 2 : 3).fill(d).join(" "));

export function containsPhone(raw: string) {
  const text = clean(raw);
  let links = "";
  // In links only a clear number counts, so file and design links with long ids still work.
  const rest = text.replace(/\b(?:https?:\/\/|www\.|wa\.me\/|t\.me\/|tel:|viber:)\S+/gi, (u) => { links += ` ${u}`; return " x "; });
  if (/wa\.me\/\+?\d{7}|(?:tel:|phone=|t\.me\/\+?|number=)(?:\+|%2B)?\d{8}/i.test(links) || STRICT.test(links)) return true;
  if (scan(rest)) return true;
  const spelled = spellOut(rest);
  return spelled !== rest && scan(spelled);
}

/** A file name such as 0911223344.pdf. Camera and screenshot names pass. */
export const phoneInFileName = (name: string) => STRICT.test(clean(name));

/** True when `next` finishes a number begun in the sender's last few messages (oldest first), e.g. "0911" then "223344". */
export function completesPhone(previous: string[], next: string) {
  if (!/\d/.test(spellOut(clean(next)))) return false;
  for (let i = previous.length - 1; i >= 0; i--) {
    const old = previous.slice(i).join(" ");
    if (containsPhone(old)) return false; // sent before this rule existed
    if (containsPhone(`${old} ${next}`)) return true;
  }
  return false;
}

export const PHONE_BLOCKED = "For your safety, phone numbers can't be shared in messages. Please keep your chat and payments on Eco Digital Hub.";
export const PHONE_BLOCKED_FORM = "Phone numbers can't be shared here. Please remove the number and keep your contact on Eco Digital Hub.";
