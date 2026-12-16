import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

/** null when env vars are missing: the page falls back to static mode (capacity from config.ts). */
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;

export type SeatStatus = {
  capacity: number;
  available: number;
  max_per_person: number;
  price: number; // per-seat price right now (early bird or regular)
  regular_price: number;
  early_bird_price: number | null;
  early_bird_until: string | null; // ISO timestamp
  is_open: boolean;
};

export type Reservation = { ref: string; amount: number };

export type ReserveError =
  | "WORKSHOP_CLOSED"
  | "INVALID_DATA"
  | "ALREADY_REGISTERED"
  | "NO_SEATS"
  | "CAPTCHA"
  | "NETWORK";

// User-facing copy stays in Spanish.
export const ERROR_MESSAGES: Record<ReserveError, string> = {
  WORKSHOP_CLOSED: "El registro para este taller ya está cerrado.",
  INVALID_DATA: "Revisa tu nombre, tu WhatsApp y el número de lugares.",
  ALREADY_REGISTERED: "Ya hay un registro con ese WhatsApp. Si necesitas cambiarlo, escribe por WhatsApp.",
  NO_SEATS: "Ya no hay suficientes lugares. Escribe por WhatsApp para entrar a la lista de espera.",
  CAPTCHA: "No pudimos verificar que eres una persona. Inténtalo de nuevo.",
  NETWORK: "No pudimos registrarte. Revisa tu conexión e inténtalo de nuevo.",
};

const toReserveError = (code: string | undefined): ReserveError =>
  code && code in ERROR_MESSAGES ? (code as ReserveError) : "NETWORK";

/** Reserves via /api/reserve (Turnstile is verified server-side). */
export async function reserve(input: {
  token: string | null;
  workshopId: string;
  name: string;
  whatsapp: string;
  email: string | null;
  seats: number;
  note: string | null;
}): Promise<{ ok: true; data: Reservation } | { ok: false; error: ReserveError }> {
  try {
    const r = await fetch("/api/reserve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const body = await r.json().catch(() => ({}));
    if (r.ok && body.ref) return { ok: true, data: body as Reservation };
    return { ok: false, error: toReserveError(body.error) };
  } catch {
    return { ok: false, error: "NETWORK" };
  }
}