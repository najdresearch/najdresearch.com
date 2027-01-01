import { startsWithUnit, cityFirst } from "./address-order.js";
// Fictional combinations only. Never use the results as delivery destinations.
const places = [
  ["Tabuk", "تبوك", "47"],
  ["Abha", "أبها", "62"],
  ["Dammam", "الدمام", "32"],
  ["Riyadh", "الرياض", "13"],
  ["Jeddah", "جدة", "23"],
  ["Taif", "الطائف", "26"],
];
const streets = [
  ["Silver Dune", "الكثيب الفضي"],
  ["Palm Brook", "جدول النخيل"],
  ["Amber Hill", "تل العنبر"],
  ["Coral Gate", "بوابة المرجان"],
  ["Lunar Garden", "حديقة القمر"],
];
const districts = [
  ["Al Manar", "المنار"],
  ["Al Rabie", "الربيع"],
  ["Al Zahra", "الزهراء"],
  ["Al Nakhil", "النخيل"],
  ["Al Noor", "النور"],
];
export function addressAlias(raw, bytes) {
  const arabic = /[ء-ي]/u.test(raw);
  const lang = Number(arabic);
  const original = raw
    .toLowerCase()
    .replace(/[٠-٩۰-۹]/gu, (c) => String(c.charCodeAt(0) & 15));
  const choose = (pool, i) => {
    const choices = pool.filter(
      (row) => !row.slice(0, 2).some((v) => original.includes(v.toLowerCase())),
    );
    return choices[bytes[i] % choices.length];
  };
  const city = choose(places, 0),
    street = choose(streets, 1),
    district = choose(districts, 2);
  if (!city || !street || !district)
    throw Error("No unused address components");
  const fresh = (offset, base, size, prefix = "") => {
    let n = bytes[offset] * 256 + bytes[offset + 1];
    for (let i = 0; i < size; i++) {
      const digits = prefix + (base + ((n + i) % size));
      if (!original.includes(digits)) return digits;
    }
    throw Error("No unused address number");
  };
  const house = fresh(3, 1000, 9000);
  const country = aliasData.country.test(raw) ? (arabic ? "، السعودية" : ", Saudi Arabia") : "";
  const leading = startsWithUnit.test(raw);
  const postal = aliasData.postal.test(raw) ? " " + fresh(5, 100, 900, city[2]) : "";
  const unit = leading || aliasData.unit.test(raw) ? (arabic ? "شقة " : "Unit ") + fresh(7, 10, 90) : "";
  const road = house + (arabic ? " شارع " + street[lang] : " " + street[lang] + " Road");
  const parts = cityFirst.test(raw)
    ? [city[lang], "حي " + district[lang], "شارع " + street[lang], "مبنى " + house, unit, postal.trim()]
    : [...(leading ? [unit, road] : [road, unit]), (arabic ? "حي " : "") + district[lang], city[lang] + postal];
  const line = parts.filter(Boolean).join(arabic ? "، " : ", ") + country;
  const zero = /[٠-٩]/u.test(raw) ? 0x660 : /[۰-۹]/u.test(raw) ? 0x6f0 : 0x30;
  return line.replace(/[0-9]/g, (d) => String.fromCharCode(zero + Number(d)));
}

export const aliasData = {
  places, streets, districts,
  country: /(?:Saudi Arabia|KSA|السعودية)$/iu,
  postal: /(?:^|[\s،,])\p{Nd}{5}(?:-\p{Nd}{4})?(?=$|[,،])/u,
  unit: /(?:apt\.?|suite|flat|unit|شقة|وحدة|مكتب)\s*(?:رقم\s*)?#?\p{Nd}/iu,
};
