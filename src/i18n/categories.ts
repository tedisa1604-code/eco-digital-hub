/**
 * Amharic, Tigrinya, Oromo and Afar names for the standard categories, matched by their English name in the database.
 * Categories an admin adds later show their stored name until a translation is added here.
 */
const NAMES: Record<string, { am: string; ti: string; om: string; aa: string }> = {
  "Web Development": { am: "የድረ ገጽ ልማት", ti: "ምምዕባል መርበብ ሓበሬታ", om: "Misooma Weebsaayitii", aa: "Weebsaytih Missinoh" },
  "Mobile App Development": { am: "የሞባይል መተግበሪያ ልማት", ti: "ምምዕባል መተግበሪ ሞባይል", om: "Misooma Appii Moobaayilaa", aa: "Mobaayil Appih Missinoh" },
  "Graphic Design": { am: "ግራፊክ ዲዛይን", ti: "ግራፊክ ዲዛይን", om: "Dizaayinii Giraafikii", aa: "Giraafik Dizaayin" },
  "UI/UX Design": { am: "የተጠቃሚ በይነገጽ እና ልምድ (UI/UX) ዲዛይን", ti: "ዲዛይን መራኸቢ ተጠቃሚን ተሞክሮን (UI/UX)", om: "Dizaayinii UI/UX", aa: "UI/UX Dizaayin" },
  "Digital Marketing": { am: "ዲጂታል ማርኬቲንግ", ti: "ዲጂታል ዕዳጋ", om: "Gabaa Dijitaalaa", aa: "Dijitaal Marketing" },
  "Social Media Management": { am: "የማኅበራዊ ሚዲያ አስተዳደር", ti: "ምምሕዳር ማሕበራዊ ሚድያ", om: "Bulchiinsa Miidiyaa Hawaasaa", aa: "Sooshal Miidiyah Gexso" },
  "Content Writing": { am: "የይዘት ጽሑፍ", ti: "ምጽሓፍ ትሕዝቶ", om: "Barreeffama Qabiyyee", aa: "Qangara Xagu" },
  "Translation": { am: "ትርጉም", ti: "ትርጉም", om: "Hiikkaa", aa: "Turjumaan" },
  "Video Editing": { am: "የቪዲዮ አርትዖት", ti: "ምእራም ቪድዮ", om: "Gulaallii Viidiyoo", aa: "Viidiyo Massoysa" },
  "Photography": { am: "ፎቶግራፊ", ti: "ስእሊ ምልዓል", om: "Suuraa Kaasuu", aa: "Suura Ubulsa" },
  "Data Entry": { am: "የመረጃ ማስገባት", ti: "ምእታው ሓበሬታ", om: "Galmee Daataa", aa: "Daata Culsa" },
  "Virtual Assistance": { am: "የርቀት ረዳትነት", ti: "ርሑቕ ሓገዝ", om: "Gargaarsa Fagootiin", aa: "Fagih Catoh" },
  "Administrative Support": { am: "የአስተዳደር ድጋፍ", ti: "ምምሕዳራዊ ደገፍ", om: "Deeggarsa Bulchiinsaa", aa: "Idaarah Catoh" },
  "Accounting and Finance": { am: "ሂሳብ አያያዝ እና ፋይናንስ", ti: "ሕሳብን ፋይናንስን", om: "Herregaa fi Faayinaansii", aa: "Akawunti kee Faynaans" },
  "AI and Automation": { am: "ሰው ሠራሽ አስተውሎት (AI) እና አውቶሜሽን", ti: "ሰብ ዝሰርሖ ኣእምሮ (AI) ከምኡ'ውን ኣውቶሜሽን", om: "AI fi Ofumaan Hojjechiisuu", aa: "AI kee Otomeeshin" },
  "Data Analysis": { am: "የመረጃ ትንተና", ti: "ትንተና ሓበሬታ", om: "Xiinxala Daataa", aa: "Daatah Xiinxalo" },
  "Education and Training": { am: "ትምህርት እና ስልጠና", ti: "ትምህርትን ስልጠናን", om: "Barnoota fi Leenjii", aa: "Barittoo kee Leenjii" },
  "Research and Consultancy": { am: "ጥናት እና ማማከር", ti: "መጽናዕትን ምኽርን", om: "Qorannoo fi Gorsa", aa: "Kalaltoo kee Kassiisa" },
  "Customer Support": { am: "የደንበኞች ድጋፍ", ti: "ደገፍ ዓማዊል", om: "Deeggarsa Maamiltootaa", aa: "Maamiltoh Catoh" },
  "Other Professional Services": { am: "ሌሎች ሙያዊ አገልግሎቶች", ti: "ካልኦት ሞያዊ ኣገልግሎታት", om: "Tajaajila Ogummaa Biroo", aa: "Tama Ogummah Tajaajil" },
};

/** The category's name in the given language (falls back to the stored name). */
export function catName(name: string | null | undefined, locale: string): string {
  if (!name) return "";
  return (locale !== "en" ? NAMES[name]?.[locale as "am" | "ti" | "om" | "aa"] : undefined) ?? name;
}
