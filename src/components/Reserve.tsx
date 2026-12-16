// POST /api/reserve — verifies Turnstile, then calls the `reserve` RPC with the Supabase secret key.
// The secret key never reaches the browser.

const DB_ERRORS = ["WORKSHOP_CLOSED", "INVALID_DATA", "ALREADY_REGISTERED", "NO_SEATS"] as const;

type Body = {
  token?: string;
  workshopId?: string;
  name?: string;
  whatsapp?: string;
  email?: string | null;
  seats?: number;
  note?: string | null;
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

async function verifyTurnstile(token: string | undefined, ip: string | null): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true; // no secret configured (local dev): skip verification
  if (!token) return false;
  const form = new URLSearchParams({ secret, response: token });
  if (ip) form.set("remoteip", ip);
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
  const data = (await r.json().catch(() => ({}))) as { success?: boolean };
  return data.success === true;
}

export async function POST(request: Request) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return json({ error: "CONFIG" }, 500);

  let body: Body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "INVALID_DATA" }, 400);
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  if (!(await verifyTurnstile(body.token, ip))) return json({ error: "CAPTCHA" }, 403);

  const r = await fetch(`${url}/rest/v1/rpc/reserve`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" }, // sb_ keys go on apikey only (they are not JWTs)
    body: JSON.stringify({
      p_workshop: String(body.workshopId ?? ""),
      p_name: String(body.name ?? "").slice(0, 120),
      p_whatsapp: String(body.whatsapp ?? "").slice(0, 30),
      p_email: body.email ? String(body.email).slice(0, 200) : null,
      p_seats: Number(body.seats) || 0,
      p_note: body.note ? String(body.note).slice(0, 1000) : null,
    }),
  });

  const data = (await r.json().catch(() => null)) as { ref?: string; amount?: number; message?: string } | null;
  if (r.ok && data?.ref) return json({ ref: data.ref, amount: data.amount });

  const code = DB_ERRORS.find((c) => data?.message?.includes(c));
  return json({ error: code ?? "NETWORK" }, code ? 409 : 502);
}