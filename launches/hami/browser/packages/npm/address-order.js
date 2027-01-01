// These component patterns are shared by detection and alias formatting.
export const englishUnit = String.raw`(?:(?:apartment|apt\.?|suite|ste\.?|flat|unit)[ \t]*(?:no\.?[ \t]*)?#?[ \t]*|#)[A-Z]?\d{1,5}[A-Z]?`;
export const arabicBuilding = String.raw`(?:مبنى|المبنى|عمارة|بناية|منزل|فيلا)(?:[ \t]+رقم)?[ \t]*[:#]?[ \t]*\p{Nd}{1,5}`;
export const startsWithUnit = new RegExp("^" + englishUnit, "iu");
export const cityFirst = new RegExp(
  "^[ء-ي][^،,\\n]*?[,،–—-]\\s*حي\\s+.*" + arabicBuilding,
  "su",
);
