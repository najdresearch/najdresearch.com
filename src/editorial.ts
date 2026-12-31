import type { MarkdownInstance } from "astro";
type Meta = {
  title: string;
  summary: string;
  category: string;
  order: number;
  updated?: string;
  learned?: string;
  limits?: string;
  reuse?: string;
  published?: string; // Quoted ISO date in Markdown frontmatter
  updateTitle?: string;
  homepage?: { title?: string; category?: string; summary: string };
  featured?: number; // Homepage order for undated work
  link?: string;
  action?: string;
  custom?: boolean;
};
const entries = import.meta.glob<MarkdownInstance<Meta>>("./editorial/*/*.md", {
  eager: true,
});
const local = process.env.HAMI_LOCAL === "1";
export const arenaRoot = local ? "http://127.0.0.1:4387/" : "https://najdarena.com/";
export const docsRoot = local
  ? "http://127.0.0.1:4467/"
  : "https://docs.najdresearch.com/";
function collection(kind: string) {
  return Object.entries(entries)
    .filter(([path]) => path.startsWith("./editorial/" + kind + "/"))
    .map(([path, entry]) => {
      const id = path.split("/").pop()!.slice(0, -3);
      const meta = entry.frontmatter;
      if (
        !meta.title ||
        !meta.category ||
        !meta.summary ||
        !Number.isFinite(meta.order)
      )
        throw Error("Missing metadata in " + path);
      if (kind === "blog" && !(meta.learned && meta.limits && meta.reuse))
        throw Error("Missing research record in " + path);
      if (
        meta.updated &&
        (typeof meta.updated !== "string" ||
          !Number.isFinite(Date.parse(meta.updated)) ||
          new Date(meta.updated).toISOString().slice(0, 10) !== meta.updated)
      )
        throw Error("Invalid revision date in " + path);
      if (
        meta.published !== undefined &&
        (typeof meta.published !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(meta.published) ||
          !Number.isFinite(Date.parse(meta.published)) ||
          new Date(meta.published).toISOString().slice(0, 10) !==
            meta.published)
      )
        throw Error("Invalid publication date in " + path);
      const href =
        kind === "projects" && id === "arena" && local
          ? arenaRoot
          : meta.link || "/" + kind + "/" + id + "/";
      return { ...meta, id, href, Content: entry.Content };
    })
    .sort((a, b) => a.order - b.order);
}
export const resources = collection("resources");
export const projects = collection("projects");
export const research = collection("research");
export const blog = collection("blog");

// Display dated updates first. Keep undated work explicitly curated until publication.
export const updates = [...blog, ...research, ...projects]
  .filter(
    entry =>
      blog.includes(entry) ||
      entry.published ||
      entry.updated ||
      entry.featured !== undefined ||
      research.includes(entry)
  )
  .sort(
    (a, b) =>
      (b.updated ?? b.published ?? "").localeCompare(
        a.updated ?? a.published ?? ""
      ) || (a.featured ?? Infinity) - (b.featured ?? Infinity)
  );
export const latest = updates.filter(entry => blog.includes(entry)).slice(0, 4);
export const formatDate = (date: string) =>
  new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
