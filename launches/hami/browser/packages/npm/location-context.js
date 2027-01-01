import core from "./core.js";
// A public bulletin can carry a city heading, and a count can precede a
// street-project title. Only suppress a lone ambiguous span when the whole
// short message has that structure. Keep addresses and mixed records intact.
const arabicWords = String.raw`[ء-ي]+(?: +[ء-ي]+){0,3}`;
const area = String.raw`(?:حي|شارع|طريق|ميدان|منطقة) +${arabicWords} *[,،] *`;
const publicSite = String.raw`(?:مبنى +)?(?:المدرسة|المدارس|البلدية|المكتبة|المركز|المتحف|الحديقة|المستشفى|الجامعة|الجسر|المطار)`;
const civic = [
  // Public works, aggregate counts and costs.
  String.raw`مشروع (?:ترميم|تطوير|صيانة|توسعة|إنشاء|إصلاح|تحسين|تأهيل) (?:الطرق|الشوارع|الجسور|الحدائق|الأرصفة|الإنارة|المدارس|المرافق)(?: رقم \p{Nd}{1,7})?`,
  String.raw`عدد (?:المباني|المدارس|الحدائق|الشوارع|المرافق|المشاريع|الجسور) \p{Nd}{1,8}`,
  String.raw`(?:تكلفة|ميزانية)(?: المشروع)? \p{Nd}{1,8} (?:ريال|ريالا|ر\.س)`,
  // Facility status and public schedules.
  String.raw`${publicSite} (?:مغلق|مغلقة|مفتوح|مفتوحة|قيد الصيانة)`,
  String.raw`(?:موعد )?(?:زيارة|افتتاح|إغلاق|صيانة) ${publicSite}(?: غدا| اليوم| قريبا| مؤقتا)?`,
  String.raw`(?:حي|شارع|ميدان) (?:جديد|المدينة) ينتظر (?:افتتاح|توسعة|صيانة) ${publicSite}`,
];
// A neighborhood or street qualifier can itself describe a private home.
const privateContext =
  /(?:عنوان|منزل|سكن|بيتي|شقة|العميل|الموظف|المريض|المستفيد|إقامة|توصيل|تسليم|المقيم|عائل|الشخصي)/u;
const bulletin = new RegExp(
  String.raw`^(?:${area}){0,2}(?:${civic.join("|")})[.!]?$`,
  "u",
);
const englishBulletin =
  /^(?:road|park|school|bridge|library|street|municipal) (?:maintenance|repairs?|closures?|construction|improvements?|upgrades?)(?: project)?(?: #?\d{1,7}| today| tomorrow)?[.!]?$/i;
const streetTitle =
  / (?:drive|lane|street|avenue|road|boulevard|court|way|terrace|place|parkway)$/i;
const count =
  /^(?:please )?(?:review|audit|compare|count|check|summarize|process|archive) \p{Nd}{1,7}$/iu;
const reports =
  /^(?:reports|inspections|surveys|assessments|audits|work orders) (?:for|under|from) (?:project|programme|program|contract|phase|batch) (?:no\.? )?#?\p{Nd}{1,8}[.!]?$/iu;

export const publicPatterns = {
  bulletin,
  englishBulletin,
  privateContext,
  streetTitle,
  count,
  reports,
};

// Only disambiguate isolated hits. Never drop a component of a postal address.
export const standalone = {
  site: /(?:^|[\s،:])(?:[بلفو]?(?:مستودع|جامعة|جامعه|ميناء|مطار|مرور|بلدية|طرق|مدارس|محكمة|فرع|مكتب إيجار|مكتب ايجار+|مقر|صحراء)|الجهة|مقر العمل|مقر الجامعة)[: \t]+$/u,
  ending: /^[\s.،؛!?؟:|–—-]|^$/u,
  address:
    /(?:عنوان|سكن|منزل|بيتي|توصيل|[يتأ]درس|دراستي|تسكن|إقامته|مقر سكن|التسليم|محل الإقامة|الميلاد|إقامتي|شقة|شارع|مبنى|حي[ \t]+|موقع العميل|موقع الموظف)/u,
  institution:
    /(?:^|[\s،:])(?:[وبف]?(?:مستشفى|جامعة|جامعه|مركز|مدينة|مطار|كلية|مدرسة)) (?:الملك|الأمير|الأميرة|الامير|الاميرة)[ \t]+$/u,
  namesake:
    /^(?:فيصل|فهد|خالد|سعود|عبدالله|عبدالعزيز|سلمان|سلطان|نورة)(?: التخصصي)?$/u,
};

const p = standalone;
// A row requires all probes. Uppercase fields anchor the end strictly in Python.
export const cues = {
  LOCATION: [
    { L: /(?:^|\s)(?:أغلق|اغلق|استقبل|عالج|راجع|أنجز|انجز|سجل)[ \t]+(?:فريق|قسم|مركز|مكتب|إدارة|ادارة)[ \t]+[ء-ي ]{1,48}[ \t]+في[ \t]+$/u, R: /^[ \t]+[0-9٠-٩]+[ \t]+(?:طلبا|طلباً|طلب|شكوى|بلاغا|بلاغاً|حالة|معاملة)[.!؟]?$/u },
    { L: /(?:^|\s)(?:(?:closed|resolved|processed|received|handled|reviewed) [0-9]+ (?:cases|tickets|requests|reports|applications|complaints) in|(?:أغلق|اغلق|استقبل|عالج|راجع|أنجز|انجز|سجل)[ \t]+(?:فريق|قسم|مركز|مكتب|إدارة|ادارة)[ \t]+[ء-ي ]{1,48}[ \t]+[0-9٠-٩]+[ \t]+(?:طلبا|طلباً|طلب|شكوى|بلاغا|بلاغاً|حالة|معاملة)[ \t]+في)[ \t]+$/iu, tail: /^[.!؟]?$/ },
    { L: /(?:^|[\s،:])(?:[وبفل]?(?:فرع|مستودع|جامعة|جامعه|مطار|ميناء)|(?:وزارة|وزاره) (?:الصحة|الصحه|التعليم|التجارة|التجاره|النقل)|فرع (?:الوزارة|الوزاره|[ء-ي]+) في|مقر (?:الشركة|الشركه|المؤسسة|المؤسسه)[ \t]*[:：])[ \t]+$/u },
    { L: /(?:^|[\s،:])(?:شرك[هة]|مؤسس[هة]|مجموع[هة]|مجمع)[ \t]+$/u, r: /^[ \t]+(?:للمقاولات|للتقنية|للتجاره|للتجارة|التجاري|الصناعي|للخدمات)(?=[\s،.!]|$)/u },
    { L: /(?:^|[\s،:])(?:خارج|برا|داخل)[ \t]+$/u, V: /^(?:السعودية|المملكة العربية السعودية|الكويت|البحرين|الإمارات|سلطنة عمان|قطر)$/u },
    { empty: /^$/, r: /^[ \t]+(?:مول|سنتر)(?=[\s،.!]|$)/u },
  ],
  PERSON: [
    { L: p.institution, V: p.namesake },
    { L: /(?:^|[\s،])(?:العميل|الموظف|الموظفة|العميلة|المتصل|المتحدث)[ \t]*[:：][ \t]*$/u, V: /^(?:شوف|جزاكم|وصلني|ثبتوا|يالله|أبشري|شكرا|شكراً|إي)$/u },
    { L: /(?:^|[\s،])(?:بحثت|دورت|دخلت|ضغطت|رحت)[ \t]+$/u, V: /^علي$/, r: /^[ \t]+(?:موقع|تطبيق|رابط|منصة|منصه|بوابة|بوابه)[ \t]+/u },
  ],
  local: {
    DATE: [{ l: /(?:تاريخ الإصدار|تاريخ النشر|تاريخ الطباعة|حرر في|تاريخ التقرير|تاريخ التعميم|الإصدار [ء-ي]+)[: \t]+$/u }],
    LOCATION: [
      { l: /(?:^|[\s،])(?:[وبفل]?(?:مستودع|مطار|ميناء|بلدية|مرور|مدارس|طرق|متحف|سوق)|(?:مقر|فرع) الشرك[ةه]|(?:مركز|مكتب) (?:خدمات|إيجار)|محكم[ةه] في|التحكيم في|مقر العمل|موقع المقر|مدينة المقر)[ \t]*[:：]?[ \t]+$/u },
      { l: /(?:^|[\s،])(?:ال)?(?:حادث|حفل|مؤتمر|معرض|مهرجان|ندوة|مباراة|بطولة) في[ \t]+$/u },
    ],
    PERSON: [
      { V: /^علي$/, l: /(?:^|[\s،])(?:قدمت|تقدمت|اتصل|التأثير|إلزامي|مفروض|ردوا|رد|بحثت|دورت)[ \t]+$/u, r: /^[ \t]+(?:وظيف[ةه]|طلب|موقع|تطبيق|الخدم[ةه]|رابط|بخصوص)(?=[\s،.]|$)/u },
      { l: p.institution, V: p.namesake },
      { l: /(?:^|[\s،])(?:العميل|الموظف|الموظفة|العميلة|المتصل|المتحدث)[ \t]*[:：]?[ \t]+$/u, V: /^(?:جزاكم|أبشري|شوف|يالله|مشكور|وصلني|ثبتوا|هناك|إي)$/u, r: /^(?:[ \t]+(?:الله|يا|والله|إشعار|اشعار|وما|بس|عساك|لوح[ةه])|،[ \t]*وما)/u },
    ],
  },
};
function matches(rows, parts) {
  return rows.some(row => Object.entries(row).every(([k, rx]) => rx.test(parts[k])));
}

function bulletinCue(location, left, right, value) {
  const before = left.trim().replace(/[ \t]+/g, " ");
  const tail = right.replace(/[ \t]+/g, " ").trimEnd();
  const head = location && !before && tail.match(/^ *[,،:–—-] *(.*)$/u);
  if (head) {
    const body = head[1].replace(/[\u064b-\u065f\u0670]/gu, "");
    return 256 * privateContext.test(body) | 16 * (bulletin.test(body) || englishBulletin.test(body));
  }
  return 512 * streetTitle.test(value) | 1024 * count.test(before) |
    2048 * (tail.startsWith(" ") && reports.test(tail.trimStart()));
}

export function applyLocationContext(text, spans) {
  const single = spans.length === 1;
  return spans.filter(({ type, start, end, text: v }) => {
    const location = type === "LOCATION";
    if (!Object.hasOwn(cues.local, type)) return true;
    const l = text.slice(Math.max(0, start - 80), start), r = text.slice(end, end + 36);
    let flags = single ? 2 : 0;
    if (p.ending.test(r)) {
      if (matches(cues.local[type], { l, V: v, r })) flags |= 1;
      if (location && p.site.test(l)) flags |= 32;
      if (location && p.address.test(l + r)) flags |= 64;
    }
    if (location && v === "الخبر" && /^(?:ة|ات|ه)(?:[\s،.:]|$)/u.test(r)) flags |= 128;
    if (single && type !== "DATE") {
      const L = text.slice(0, start), R = text.slice(end);
      if (location && p.address.test(text)) flags |= 4;
      if ((!R || /^[\s،.؟!؛:…-]/u.test(R)) &&
          matches(cues[type], { L, R, V: v, r: R, tail: R.trim(), empty: L.trim() })) flags |= 8;
      if (text.length <= 240 && !/[\r\n]/.test(text)) flags |= bulletinCue(location, L, R, v);
    }
    return !core.context(0, flags, text.length);
  });
}
