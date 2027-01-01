import { merge } from "./spans.js";
import core from "./core.js";
import { applyLocationContext } from "./location-context.js";
import { englishUnit, arabicBuilding } from "./address-order.js";
// Require building number + street grammar + a locality and postcode.
// Without a postcode require an explicit address label and two locality parts.
const word = String.raw`[\p{L}\p{M}]+(?:[-'’][\p{L}\p{M}]+)*`;
const words = String.raw`${word}(?:[ \t]+${word}){0,5}`;
const separator = String.raw`(?:[ \t]*[,،][ \t]*(?:\r?\n[ \t]*)?|[ \t]+[-–—][ \t]+)`;
const street = String.raw`(?:${words}[ \t]+(?:street|road|lane|avenue|drive|boulevard|court|way|circle|place|terrace|highway|parkway|st|rd|ln|ave|dr|blvd|ct|pl)\.?|(?:شارع|طريق|جادة|ممر)[ \t]+${words})`;
const unit = String.raw`(?:(?:apt\.?|suite|flat|unit|شقة|وحدة|مكتب)[ \t]*#?\p{Nd}{1,4}[A-Z]?${separator})?`;
const boundary = String.raw`(?<![\p{L}\p{N}_+./-])`;
const building = String.raw`(?:(?:building|bldg\.?|مبنى|عمارة)[ \t]+(?:no\.?[ \t]+)?#?\p{Nd}{1,5}(?:${separator}|[ \t]+)|\p{Nd}{1,5}[ \t]+)`;
// A leading unit is accepted only when followed by a full numbered address.
const leadingUnit = String.raw`(?:${englishUnit}(?:${separator}|[ \t]+|\r?\n[ \t]*))?`;
const prefix = boundary + leadingUnit + building + street + separator + unit;
const locality = String.raw`(?:${words}${separator}){0,2}${words}`;
const postal = String.raw`[ \t]+\p{Nd}{5}(?:-\p{Nd}{4})?(?![\p{L}\p{N}_-])`;
const country = String.raw`(?:${separator}(?:(?:Kingdom of )?Saudi Arabia|KSA|المملكة العربية السعودية|السعودية)(?![\p{L}\p{N}]))?`;
// Anchor the left edge on the district separator. Do not absorb preceding prose.
const city = String.raw`(?:مدينة[ \t]+)?(?:المدينة المنورة|مكة المكرمة|حفر الباطن|خميس مشيط|الجبيل الصناعية|ينبع الصناعية|رأس تنورة|وادي الدواسر|[ء-ي][ء-ي\u064b-\u065f]{2,22})`;
const reverseUnit = String.raw`(?:${separator}(?:شقة|وحدة|مكتب)(?:[ \t]+رقم)?[ \t]*\p{Nd}{1,4})?`;
const reversePost = String.raw`(?:${separator}|[ \t]+)(?:(?:الرمز البريدي|رمز بريدي)[ \t]*:?[ \t]*)?\p{Nd}{5}(?:-\p{Nd}{4})?(?![\p{L}\p{N}_-])`;
const reverse = new RegExp(
  String.raw`${boundary}${city}${separator}حي[ \t]+${words}${separator}(?:شارع|طريق|جادة|ممر)[ \t]+${words}${separator}${arabicBuilding}(?![\p{L}\p{N}])${reverseUnit}(?:${reversePost})?${country}`,
  "gu",
);
const complete = new RegExp(prefix + locality + postal + country, "giu");
// Without a building number require an explicit district and a postal code.
const district = String.raw`(?:حي[ \t]+${words}|${words}[ \t]+District)`;
const districtTail = street + separator + district + separator + words + postal + country;
const districtLine = new RegExp(boundary + "(?=شارع|طريق|جادة|ممر)" + districtTail, "giu");
const englishDistrict = new RegExp(
  String.raw`(?:^(?![^,،\n]{0,80}\b(?:to|from|at)\b)|[:|]|\b(?:to|from|at)\b)[ \t]*(` + districtTail + ")",
  "gimu",
);
const labelled = new RegExp(
  String.raw`(?:\baddress|العنوان|عنوان السكن|عنوان التوصيل)[ \t]*[:：][ \t]*(${prefix}${words}${separator}${words})(?=[ \t]*(?:[|;؛.!؟\r\n]|$))`,
  "giu",
);

export const postalCue = /[,،]|[ \t][-–—][ \t]/u;
export const postalPatterns = [
  complete,
  reverse,
  districtLine,
  englishDistrict,
  labelled,
];
export const exclusions = [
  /(?:[,،]\s*)(?:ticket|invoice|case|order|ref|code|report|contract|رقم|الطلب|البلاغ|الفاتورة|العقد)(?:\s|$)/iu,
  /\b(?:miles?|kilometers?|metres?|meters?)\s+of\b/iu,
];
export function addressSpans(text, spans) {
  if (!postalCue.test(text)) return applyLocationContext(text, spans);
  const found = [];
  for (const pattern of postalPatterns) {
    for (const match of text.matchAll(pattern)) {
      const value = match[1] ?? match[0];
      // A year or count and a document number can resemble a postal address.
      if (exclusions.some((pattern) => pattern.test(value))) continue;
      const end = match.index + match[0].length;
      found.push({ start: end - value.length, end, type: "ADDRESS", text: value });
    }
  }
  return found.length ? merge(text, spans, found) : applyLocationContext(text, spans);
}

// Contextual SDK grammar. Order only breaks ties between coextensive fields.
const spokenDigit = "(?:صفر|واحد|واحده|[اإ]ثنين|اتنين|ثلاث[ةه]|تلات[ةه]|[اأ]ربع[ةه]|خمس[ةه]|ست[ةه]|سبع[ةه]|[ثت]ماني[ةه]|تسع[ةه])";
export const spokenDigits = max => new RegExp("(?:" + spokenDigit + "[ \\t]+){3," + max + "}" + spokenDigit, "gu");
export const enterprise = {
  jwt: /eyJ[A-Za-z0-9٠-٩_-]{6,}\.[A-Za-z0-9٠-٩_-]{5,}\.[A-Za-z0-9٠-٩_-]{6,}/gu,
  medicine:
    /مستشف|صيدلي|عياد|تشخيص|الطب|صحي|الصحة|الصحه|المريض|مريض|علاج|طبيب|تأمين|تقرير طب|ملف|clinic|medical|patient|\bmrn\b/iu,
  staff:
    /وظيف|موظ|توظيف|العمل|العمال|التطوير|مهندس|موارد|الإدار|القسم|الرواتب|التعيين|المستخدم|[Ee]mployee|[Ss]taff|payroll|personnel/iu,
  auth: /تحقق|تأكيد|كود|[ر]مز|سر[يها]|وصلني|يدخل|تسجيل|أرسل|جوال|أبشر|سري|[Bb]adge|passcode|otp|verification/iu,
  card: /كرت|صراف|بطاق|ائتمان|[Cc]ard|cvv|cvc|pin code/iu,
  money:
    /^[ \t]*(?:ريال|ر\.س|[Ss][Aa][Rr]|دولار|درهم|دينار|%|٪|كلم|كم |طلب|نساء|حالة|شخص|بلاغ|معاملة|[Kk][Gg]|متر)|^[.,،][0-9]/u,
  amount:
    /(?:سعر|المبلغ|ميزانية|الميزانية|بتكلفة|تكلفة|قيمة|عدد|راتب|بمبلغ|[Pp]rice|[Aa]mount|[Bb]udget|[Ss]alary|[Ss][Aa][Rr])[: \t]*$/u,
  code: /[A-Z]{1,5}-[0-9٠-٩]{4,8}|[0-9٠-٩]{3,9}/gu,
  digit: /[0-9٠-٩]/u,
  bankField:
    /\b(?:account|banking|bank field|for the bank|bank is|correct bank|as (?:the|its) bank|bank name|transfer|payroll|iban|beneficiary|remittance|payment|routing|bank[:=])/iu,
  bank: /\b(?:Bank [A-Z][a-zA-Z]{2,}|Banque [A-Z][a-zA-Z]+ [A-Z][a-zA-Z]+|(?:[A-Z][a-zA-Z0-9]+ ){1,4}Bank(?: Saudi Arabia)?)\b/gu,
  tzField: /\b(?:time[ -]?zone|tzid|utc offset)\b/iu,
  zone: /\b(?:(?:Asia|America|Europe|Pacific|Australia|Africa|Atlantic|Indian)\/[A-Za-z_]+(?:\/[A-Za-z_]+)?|UTC[+-][0-9]{2}:[0-9]{2})\b/gu,
  secretContext:
    /مرور|باسورد|كلم[هة]\s*سر|سري|تسجيل|دخول|ادخل|مفتاح|مصادق|تسريب|حساب|لوح[ةه]|تشفير|خادم|مستخدم|توقيع|password|log[ -]?in|secret|credential|passphrase|api.?key|token|access.key/iu,
  token: /[A-Za-z0-9٠-٩_$@#!%&*+~-]{7,160}/gu,
  strong:
    /[!@#$%&*~]|[A-Za-z]{3,}[_$!]?[0-9٠-٩]{3,}|[A-Za-z0-9]{4,}_[A-Za-z0-9]{4,}/u,
  spoken: spokenDigits(7),
  db: /(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|mssql):\/\/[^\s"'<>]+|(?:Server|Host|Data Source)=[^\r\n"']{1,240}?;[^\r\n"']{1,160}?(?:Password|Pwd)=[^\s"']+/giu,
};

// Bit order matches the predicates in Policy.lean. A group matches any listed probe.
const p = enterprise;
export const fields = {
  names: ["", "RECORD", "EMPLOYEE_ID", "MEDICAL_RECORD", "CVV", "PII", "PIN", "OTP", "API_KEY", "PASSWORD", "ORG", "TOKEN", "DB_CONNECTION"],
  globals: { medical: p.medicine, staff: p.staff, card: p.card, auth: p.auth, arabic: /[ء-ي]/, secret: p.secretContext },
  code: [
    { r: p.money, l: p.amount, left: /[0-9٠-٩][\/-]$/, right: /^[\/-][0-9٠-٩]/ },
    { v: /^(?:INV|RFC|ISO|ISBN|CVE)-/ }, { v: /-/ }, "medical", "staff", "card",
    { v: /^(?:19|20|14|١٩|٢٠|١٤)/ }, { l: p.auth },
    { l: /مرجع[ :]*$/, r: /سحب/ }, "auth", "arabic", { l: /[0-9٠-٩][.,،]$/ },
  ],
  token: [
    { v: /[A-Za-z]/ }, { v: p.digit }, { L: /[.@]$/, r: /^@/ }, "secret",
    { l: /مفتاح|api|secret/i }, { v: /[!@$#%*]/ }, { v: /^[A-Za-z]{4,}[0-9٠-٩]{4,}[A-Za-z]*$/ }, { v: p.strong }, "arabic",
  ],
  scans: { code: 1, bank: 10, zone: 5, jwt: 11, db: 12, spoken: 7, token: 2 },
  guards: { bank: p.bankField, zone: p.tzField },
  word: /[A-Za-z0-9٠-٩_]/,
};

// Compile the shared probes once. Most tokens need several of these checks.
const probes = Object.fromEntries(["code", "token"].map(key => [key,
  fields[key].map(probe => typeof probe === "string" ? probe : Object.entries(probe))]));

export function contextualSpans(text, spans, scans = fields.scans) {
  const hits = addressSpans(text, spans), extra = [], globals = {};
  for (const key in scans) {
    const rx = p[key];
    rx.lastIndex = 0;
    for (let m; (m = rx.exec(text));) {
      const v = m[0], start = m.index, end = start + v.length;
      if (key === "token" && v.length < 20 && !p.digit.test(v)) continue; // Policy.short_word
      let flags = fields.word.test(text[start - 1] ?? "") ? 4096 : 0;
      if (fields.word.test(text[end] ?? "")) flags |= 8192;
      if (fields.guards[key]?.test(text)) flags |= 16384;
      if (probes[key]) {
        const l = text.slice(Math.max(0, start - 60), start), r = text.slice(end, end + 32);
        const parts = { v, l, L: l, r, left: l, right: r };
        probes[key].forEach((probe, i) => {
          if (typeof probe === "string" ? (globals[probe] ??= fields.globals[probe].test(text))
              : probe.some(([k, rx]) => rx.test(parts[k]))) flags |= 1 << i;
        });
      }
      const type = fields.names[core.context(scans[key], flags, v.length)];
      if (type) extra.push({ start, end, text: v, type });
    }
  }
  return extra.length ? merge(text, hits.concat(extra)) : hits;
}
