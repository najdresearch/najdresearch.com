import snapshot from "@/data/hami-pii.json?raw";

export const GET = () =>
  new Response(snapshot, { headers: { "Content-Type": "application/json" } });
