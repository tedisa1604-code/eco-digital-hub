/**
 * Amharic, Tigrinya and Oromo names for the standard categories, matched by their English name in the database.
 * Categories an admin adds later show their stored name until a translation is added here.
 */
const NAMES: Record<string, { am: string; ti: string; om: string }> = {
  "Web Development": { am: "የድረ ገጽ ልማት", ti: "ምምዕባል መርበብ ሓበሬታ", om: "Misooma Weebsaayitii" },
  "Mobile App Development": { am: "የሞባይል መተግበሪያ ልማት", ti: "ምምዕባል መተግበሪ ሞባይል", om: "Misooma Appii Moobaayilaa" },
  "Graphic Design": { am: "ግራፊክ ዲዛይን", ti: "ግራፊክ ዲዛይን", om: "Dizaayinii Giraafikii" },
  "UI/UX Design": { am: "የተጠቃሚ በይነገጽ እና ልምድ (UI/UX) ዲዛይን", ti: "ዲዛይን መራኸቢ ተጠቃሚን ተሞክሮን (UI/UX)", om: "Dizaayinii UI/UX" },
  "Digital Marketing": { am: "ዲጂታል ማርኬቲንግ", ti: "ዲጂታል ዕዳጋ", om: "Gabaa Dijitaalaa" },
  "Social Media Management": { am: "የማኅበራዊ ሚዲያ አስተዳደር", ti: "ምምሕዳር ማሕበራዊ ሚድያ", om: "Bulchiinsa Miidiyaa Hawaasaa" },
  "Content Writing": { am: "የይዘት ጽሑፍ", ti: "ምጽሓፍ ትሕዝቶ", om: "Barreeffama Qabiyyee" },
  "Translation": { am: "ትርጉም", ti: "ትርጉም", om: "Hiikkaa" },
  "Video Editing": { am: "የቪዲዮ አርትዖት", ti: "ምእራም ቪድዮ", om: "Gulaallii Viidiyoo" },
  "Photography": { am: "ፎቶግራፊ", ti: "ስእሊ ምልዓል", om: "Suuraa Kaasuu" },
  "Data Entry": { am: "የመረጃ ማስገባት", ti: "ምእታው ሓበሬታ", om: "Galmee Daataa" },
  "Virtual Assistance": { am: "የርቀት ረዳትነት", ti: "ርሑቕ ሓገዝ", om: "Gargaarsa Fagootiin" },
  "Administrative Support": { am: "የአስተዳደር ድጋፍ", ti: "ምምሕዳራዊ ደገፍ", om: "Deeggarsa Bulchiinsaa" },
  "Accounting and Finance": { am: "ሂሳብ አያያዝ እና ፋይናንስ", ti: "ሕሳብን ፋይናንስን", om: "Herregaa fi Faayinaansii" },
  "AI and Automation": { am: "ሰው ሠራሽ አስተውሎት (AI) እና አውቶሜሽን", ti: "ሰብ ዝሰርሖ ኣእምሮ (AI) ከምኡ'ውን ኣውቶሜሽን", om: "AI fi Ofumaan Hojjechiisuu" },
  "Data Analysis": { am: "የመረጃ ትንተና", ti: "ትንተና ሓበሬታ", om: "Xiinxala Daataa" },
  "Education and Training": { am: "ትምህርት እና ስልጠና", ti: "ትምህርትን ስልጠናን", om: "Barnoota fi Leenjii" },
  "Research and Consultancy": { am: "ጥናት እና ማማከር", ti: "መጽናዕትን ምኽርን", om: "Qorannoo fi Gorsa" },
  "Customer Support": { am: "የደንበኞች ድጋፍ", ti: "ደገፍ ዓማዊል", om: "Deeggarsa Maamiltootaa" },
  "Other Professional Services": { am: "ሌሎች ሙያዊ አገልግሎቶች", ti: "ካልኦት ሞያዊ ኣገልግሎታት", om: "Tajaajila Ogummaa Biroo" },
};

/** The category's name in the given language (falls back to the stored name). */
export function catName(name: string | null | undefined, locale: string): string {
  if (!name) return "";
  return (locale !== "en" ? NAMES[name]?.[locale as "am" | "ti" | "om"] : undefined) ?? name;
}
