/**
 * Amharic and Tigrinya names for the standard categories, matched by their English name in the database.
 * Categories an admin adds later show their stored name until a translation is added here.
 */
const NAMES: Record<string, { am: string; ti: string }> = {
  "Web Development": { am: "የድረ ገጽ ልማት", ti: "ምምዕባል መርበብ ሓበሬታ" },
  "Mobile App Development": { am: "የሞባይል መተግበሪያ ልማት", ti: "ምምዕባል መተግበሪ ሞባይል" },
  "Graphic Design": { am: "ግራፊክ ዲዛይን", ti: "ግራፊክ ዲዛይን" },
  "UI/UX Design": { am: "የተጠቃሚ በይነገጽ እና ልምድ (UI/UX) ዲዛይን", ti: "ዲዛይን መራኸቢ ተጠቃሚን ተሞክሮን (UI/UX)" },
  "Digital Marketing": { am: "ዲጂታል ማርኬቲንግ", ti: "ዲጂታል ዕዳጋ" },
  "Social Media Management": { am: "የማኅበራዊ ሚዲያ አስተዳደር", ti: "ምምሕዳር ማሕበራዊ ሚድያ" },
  "Content Writing": { am: "የይዘት ጽሑፍ", ti: "ምጽሓፍ ትሕዝቶ" },
  "Translation": { am: "ትርጉም", ti: "ትርጉም" },
  "Video Editing": { am: "የቪዲዮ አርትዖት", ti: "ምእራም ቪድዮ" },
  "Photography": { am: "ፎቶግራፊ", ti: "ስእሊ ምልዓል" },
  "Data Entry": { am: "የመረጃ ማስገባት", ti: "ምእታው ሓበሬታ" },
  "Virtual Assistance": { am: "የርቀት ረዳትነት", ti: "ርሑቕ ሓገዝ" },
  "Administrative Support": { am: "የአስተዳደር ድጋፍ", ti: "ምምሕዳራዊ ደገፍ" },
  "Accounting and Finance": { am: "ሂሳብ አያያዝ እና ፋይናንስ", ti: "ሕሳብን ፋይናንስን" },
  "AI and Automation": { am: "ሰው ሠራሽ አስተውሎት (AI) እና አውቶሜሽን", ti: "ሰብ ዝሰርሖ ኣእምሮ (AI) ከምኡ'ውን ኣውቶሜሽን" },
  "Data Analysis": { am: "የመረጃ ትንተና", ti: "ትንተና ሓበሬታ" },
  "Education and Training": { am: "ትምህርት እና ስልጠና", ti: "ትምህርትን ስልጠናን" },
  "Research and Consultancy": { am: "ጥናት እና ማማከር", ti: "መጽናዕትን ምኽርን" },
  "Customer Support": { am: "የደንበኞች ድጋፍ", ti: "ደገፍ ዓማዊል" },
  "Other Professional Services": { am: "ሌሎች ሙያዊ አገልግሎቶች", ti: "ካልኦት ሞያዊ ኣገልግሎታት" },
};

/** The category's name in the given language (falls back to the stored name). */
export function catName(name: string | null | undefined, locale: string): string {
  if (!name) return "";
  return (locale === "am" || locale === "ti" ? NAMES[name]?.[locale] : undefined) ?? name;
}
