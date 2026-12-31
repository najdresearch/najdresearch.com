export const local = process.env.HAMI_LOCAL === "1";
export const liveDemo = local || !!process.env.HAMI_ASSETS_DIR || process.env.HAMI_REHEARSAL === "1";
export const docsUrl = local
  ? "http://127.0.0.1:4467/hami/"
  : "https://docs.najdresearch.com/hami/";
const id = process.env.HAMI_CHROME_STORE_ID?.trim();
if (id && !/^[a-p]{32}$/.test(id))
  throw Error("Invalid Chrome Web Store item ID");
export const storeUrl = local
  ? "/hami/chrome/"
  : id
    ? "https://chromewebstore.google.com/detail/" + id
    : null;
