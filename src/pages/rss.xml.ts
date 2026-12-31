import { SITE } from "@/config";
import { updates } from "@/editorial";
const xml = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
export function GET() {
  const items = updates.map(entry => {
    const url = xml(new URL(entry.link ?? entry.href, SITE.website).href);
    return `<item><title>${xml(entry.updateTitle ?? entry.title)}</title><link>${url}</link><guid>${url}</guid><category>${xml(entry.category)}</category><description>${xml(entry.summary)}</description>${entry.published ? `<pubDate>${new Date(entry.published).toUTCString()}</pubDate>` : ""}</item>`;
  });
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Najd Research</title><link>${SITE.website}/updates/</link><description>${xml(SITE.description)}</description><language>en</language><atom:link href="${SITE.website}/rss.xml" rel="self" type="application/rss+xml"/>${items.join("\n")}</channel></rss>`,
    { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } }
  );
}
