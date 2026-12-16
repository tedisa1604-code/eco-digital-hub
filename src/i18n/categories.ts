/**
 * Amharic, Tigrinya, Oromo, Afar, Arabic and Somali names for the standard categories, matched by their English name in the database.
 * Categories an admin adds later show their stored name until a translation is added here.
 */
const NAMES: Record<string, { am: string; ti: string; om: string; aa: string; ar: string; so: string }> = {
  "Web Development": { am: "የድረ ገጽ ልማት", ti: "ምምዕባል መርበብ ሓበሬታ", om: "Misooma Weebsaayitii", aa: "Weebsaytih Missinoh", ar: "تطوير المواقع", so: "Horumarinta Websaydhka" },
  "Mobile App Development": { am: "የሞባይል መተግበሪያ ልማት", ti: "ምምዕባል መተግበሪ ሞባይል", om: "Misooma Appii Moobaayilaa", aa: "Mobaayil Appih Missinoh", ar: "تطوير تطبيقات الجوال", so: "Horumarinta Appka Moobaylka" },
  "Graphic Design": { am: "ግራፊክ ዲዛይን", ti: "ግራፊክ ዲዛይን", om: "Dizaayinii Giraafikii", aa: "Giraafik Dizaayin", ar: "التصميم الجرافيكي", so: "Naqshadaynta Garaafigga" },
  "UI/UX Design": { am: "የተጠቃሚ በይነገጽ እና ልምድ (UI/UX) ዲዛይን", ti: "ዲዛይን መራኸቢ ተጠቃሚን ተሞክሮን (UI/UX)", om: "Dizaayinii UI/UX", aa: "UI/UX Dizaayin", ar: "تصميم واجهات وتجربة المستخدم", so: "Naqshadaynta UI/UX" },
  "Digital Marketing": { am: "ዲጂታል ማርኬቲንግ", ti: "ዲጂታል ዕዳጋ", om: "Gabaa Dijitaalaa", aa: "Dijitaal Marketing", ar: "التسويق الرقمي", so: "Suuqgeynta Dijitaalka" },
  "Social Media Management": { am: "የማኅበራዊ ሚዲያ አስተዳደር", ti: "ምምሕዳር ማሕበራዊ ሚድያ", om: "Bulchiinsa Miidiyaa Hawaasaa", aa: "Sooshal Miidiyah Gexso", ar: "إدارة وسائل التواصل الاجتماعي", so: "Maaraynta Baraha Bulshada" },
  "Content Writing": { am: "የይዘት ጽሑፍ", ti: "ምጽሓፍ ትሕዝቶ", om: "Barreeffama Qabiyyee", aa: "Qangara Xagu", ar: "كتابة المحتوى", so: "Qoraalka Nuxurka" },
  "Translation": { am: "ትርጉም", ti: "ትርጉም", om: "Hiikkaa", aa: "Turjumaan", ar: "الترجمة", so: "Turjumaad" },
  "Video Editing": { am: "የቪዲዮ አርትዖት", ti: "ምእራም ቪድዮ", om: "Gulaallii Viidiyoo", aa: "Viidiyo Massoysa", ar: "مونتاج الفيديو", so: "Tafatirka Fiidiyowga" },
  "Photography": { am: "ፎቶግራፊ", ti: "ስእሊ ምልዓል", om: "Suuraa Kaasuu", aa: "Suura Ubulsa", ar: "التصوير الفوتوغرافي", so: "Sawir-qaadis" },
  "Data Entry": { am: "የመረጃ ማስገባት", ti: "ምእታው ሓበሬታ", om: "Galmee Daataa", aa: "Daata Culsa", ar: "إدخال البيانات", so: "Gelinta Xogta" },
  "Virtual Assistance": { am: "የርቀት ረዳትነት", ti: "ርሑቕ ሓገዝ", om: "Gargaarsa Fagootiin", aa: "Fagih Catoh", ar: "المساعدة الافتراضية", so: "Caawimaad Fog" },
  "Administrative Support": { am: "የአስተዳደር ድጋፍ", ti: "ምምሕዳራዊ ደገፍ", om: "Deeggarsa Bulchiinsaa", aa: "Idaarah Catoh", ar: "الدعم الإداري", so: "Taageerada Maamulka" },
  "Accounting and Finance": { am: "ሂሳብ አያያዝ እና ፋይናንስ", ti: "ሕሳብን ፋይናንስን", om: "Herregaa fi Faayinaansii", aa: "Akawunti kee Faynaans", ar: "المحاسبة والمالية", so: "Xisaabaadka iyo Maaliyadda" },
  "AI and Automation": { am: "ሰው ሠራሽ አስተውሎት (AI) እና አውቶሜሽን", ti: "ሰብ ዝሰርሖ ኣእምሮ (AI) ከምኡ'ውን ኣውቶሜሽን", om: "AI fi Ofumaan Hojjechiisuu", aa: "AI kee Otomeeshin", ar: "الذكاء الاصطناعي والأتمتة", so: "AI iyo Otomaatig" },
  "Data Analysis": { am: "የመረጃ ትንተና", ti: "ትንተና ሓበሬታ", om: "Xiinxala Daataa", aa: "Daatah Xiinxalo", ar: "تحليل البيانات", so: "Falanqaynta Xogta" },
  "Education and Training": { am: "ትምህርት እና ስልጠና", ti: "ትምህርትን ስልጠናን", om: "Barnoota fi Leenjii", aa: "Barittoo kee Leenjii", ar: "التعليم والتدريب", so: "Waxbarasho iyo Tababar" },
  "Research and Consultancy": { am: "ጥናት እና ማማከር", ti: "መጽናዕትን ምኽርን", om: "Qorannoo fi Gorsa", aa: "Kalaltoo kee Kassiisa", ar: "البحث والاستشارات", so: "Cilmi-baaris iyo La-talin" },
  "Customer Support": { am: "የደንበኞች ድጋፍ", ti: "ደገፍ ዓማዊል", om: "Deeggarsa Maamiltootaa", aa: "Maamiltoh Catoh", ar: "دعم العملاء", so: "Taageerada Macaamiisha" },
  "Other Professional Services": { am: "ሌሎች ሙያዊ አገልግሎቶች", ti: "ካልኦት ሞያዊ ኣገልግሎታት", om: "Tajaajila Ogummaa Biroo", aa: "Tama Ogummah Tajaajil", ar: "خدمات مهنية أخرى", so: "Adeegyo Xirfadeed Kale" },
};

/** The category's name in the given language (falls back to the stored name). */
export function catName(name: string | null | undefined, locale: string): string {
  if (!name) return "";
  return (locale !== "en" ? NAMES[name]?.[locale as "am" | "ti" | "om" | "aa" | "ar" | "so"] : undefined) ?? name;
}
