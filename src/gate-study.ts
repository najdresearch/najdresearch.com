import snapshot from "./data/gate-enterprise-v1.json";
type Score = { hits: number; total: number };
type Report = {
  id: string;
  ranked: boolean;
  rows: { scope: string; mode: string; answers: Score; values: Score }[];
};
// This is the same aggregate file used by the Arena PII benchmark page.
export const report: Report = snapshot;
const row = report.rows.find(r => r.scope === "All" && r.mode === "semantic");
if (!row || report.id !== "gate-enterprise-v1" || report.ranked !== false)
  throw Error("Expected the unranked Hami Gate development study");
export const measures = [
  { label: "Required values restored", ...row.values },
  { label: "Fully correct answers", ...row.answers },
];
