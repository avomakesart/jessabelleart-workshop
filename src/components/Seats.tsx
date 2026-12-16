import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { CONFIG } from "../config";
import { supabase, type SeatStatus } from "../lib/supabase";

type SeatsContextValue = SeatStatus & { loading: boolean; live: boolean; refresh: () => Promise<void> };

const staticEarlyBird = Date.now() < new Date(CONFIG.earlyBirdUntil).getTime();
const staticStatus: SeatStatus = {
  capacity: CONFIG.capacity,
  available: Math.max(0, CONFIG.capacity - CONFIG.reserved),
  max_per_person: CONFIG.maxPerPerson,
  price: staticEarlyBird ? CONFIG.earlyBirdPrice : CONFIG.regularPrice,
  regular_price: CONFIG.regularPrice,
  early_bird_price: CONFIG.earlyBirdPrice,
  early_bird_until: CONFIG.earlyBirdUntil,
  is_open: true,
};

/** True while the early bird price is the one being charged. */
export const isEarlyBird = (s: SeatStatus) =>
  s.early_bird_price !== null && s.early_bird_until !== null && s.price === s.early_bird_price && s.price < s.regular_price;

const SeatsContext = createContext<SeatsContextValue>({
  ...staticStatus,
  loading: false,
  live: false,
  refresh: async () => {},
});

export function SeatsProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SeatStatus>(staticStatus);
  const [loading, setLoading] = useState(!!supabase);

  const refresh = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase.rpc("seat_status", { p_workshop: CONFIG.workshopId });
    if (!error && data) setStatus(data as SeatStatus);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    refresh();
    const id = setInterval(() => document.visibilityState === "visible" && refresh(), 30_000);
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  return (
    <SeatsContext.Provider value={{ ...status, loading, live: !!supabase, refresh }}>{children}</SeatsContext.Provider>
  );
}

export const useSeats = () => useContext(SeatsContext);

export function seatsLabel(s: Pick<SeatsContextValue, "available" | "capacity" | "loading" | "is_open">) {
  if (s.loading) return "Revisando lugares…";
  if (!s.is_open) return "Registro cerrado";
  return s.available
    ? `Quedan ${s.available} de ${s.capacity} lugares`
    : "Cupo lleno: escribe para entrar a lista de espera";
}