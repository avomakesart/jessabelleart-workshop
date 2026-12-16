// Vercel Cron: keeps the Supabase free-tier project from pausing due to inactivity.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("unauthorized", { status: 401 });
  }
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return new Response("missing env", { status: 500 });

  const r = await fetch(`${url}/rest/v1/rpc/seat_status`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_workshop: "night-garden-1" }),
  });
  return new Response(r.ok ? "ok" : `supabase ${r.status}`, { status: r.ok ? 200 : 502 });
}