import { ConvexHttpClient } from "convex/browser";
import { makeFunctionReference } from "convex/server";

const site = "https://godhuli67.vercel.app";
const sharePreview = makeFunctionReference("posts:sharePreview");
const date = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
});
const photos = { Chai: "food-0.jpg", Food: "food-2.jpg", Walk: "local-0.jpg", Badminton: "local-4.jpg", "Board games": "local-5.jpg" };
const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = (text) => String(text).replace(/[&<>"']/g, (character) => entities[character]);

export default async function handler(request, response) {
  if (request.method !== "GET" && request.method !== "HEAD") return response.status(405).setHeader("Allow", "GET, HEAD").end();
  const id = new URL(request.url, site).searchParams.get("id");
  if (!id || !/^[a-z0-9]{16,64}$/i.test(id)) return response.redirect(302, "/");

  const target = `/?adda=${encodeURIComponent(id)}`;
  let plan;
  try {
    const client = new ConvexHttpClient(process.env.VITE_CONVEX_URL, {
      logger: false, fetch: (input, options) => fetch(input, { ...options, signal: AbortSignal.timeout(4500) }),
    });
    plan = await client.query(sharePreview, { id });
  } catch {
    return response.redirect(302, target);
  }
  if (!plan) return response.redirect(302, target);

  const name = escape(plan.title ?? `${plan.activity} in ${plan.location}`);
  const status = plan.status === "cancelled" ? "Cancelled" : plan.status === "completed" ? "Wrapped up" : null;
  const time = plan.scheduledTime === null ? "Time to be announced" : `${date.format(plan.scheduledTime)} IST`;
  const cost = plan.cost === null ? "Ask host for cost" : plan.cost === 0 ? "Free" : `₹${plan.cost} per person`;
  const description = escape([status, plan.location, time, cost].filter(Boolean).join(" · "));
  const photo = `${site}/journal/${Object.hasOwn(photos, plan.activity) ? photos[plan.activity] : "hero.jpg"}`;
  const canonical = `${site}/api/adda?id=${encodeURIComponent(id)}`;
  response.setHeader("Content-Type", "text/html; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");
  return response.status(200).send(`<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"><title>${name} | Godhuli</title>
    <meta name="description" content="${description}"><meta property="og:type" content="website">
    <meta property="og:site_name" content="Godhuli"><meta property="og:title" content="${name}">
    <meta property="og:description" content="${description}"><meta property="og:image" content="${photo}">
    <meta property="og:url" content="${canonical}"><meta name="twitter:card" content="summary_large_image">
    <style>body{min-height:100vh;margin:0;display:grid;place-items:center;background:#f7f3eb;color:#214e3b;font:16px system-ui}main{padding:2rem;max-width:28rem}h1{font:700 2rem Georgia,serif}a{color:inherit}</style>
    </head><body><main><h1>${name}</h1><p>${description}</p><a id="open-adda" href="${target}">Open Adda in Godhuli</a></main>
    <script>location.replace(document.getElementById('open-adda').href)</script></body></html>`);
}
