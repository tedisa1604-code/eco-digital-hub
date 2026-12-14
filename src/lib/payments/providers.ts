/**
 * Ethiopian banks and mobile-money services an admin can pick when adding a receiving account.
 * Names follow logo.et's bank list (logo.et/category/banks). Logos are uploaded by the admin per account.
 */
export const WALLETS = ["telebirr", "CBE Birr", "M-PESA Ethiopia", "HelloCash", "Kacha", "awash birr"] as const;
export const BANKS = [
  "Commercial Bank of Ethiopia", "Awash Bank", "Bank of Abyssinia", "Dashen Bank", "Cooperative Bank of Oromia", "Wegagen Bank",
  "Nib International Bank", "Hibret Bank", "Abay Bank", "Ahadu Bank", "Amhara Bank", "Anbesa Bank", "Berhan Bank", "Bunna Bank",
  "Enat Bank", "Global Bank Ethiopia", "Goh Betoch Bank", "Hijra Bank", "Oromia Bank", "Rammis Bank", "Shabelle Bank", "Sidama Bank",
  "Siinqee Bank", "Siket Bank", "Tsedey Bank", "ZamZam Bank", "Zemen Bank",
] as const;
export const PROVIDERS = [...WALLETS.map((n) => ({ name: n, kind: "wallet" as const })), ...BANKS.map((n) => ({ name: n, kind: "bank" as const }))];
