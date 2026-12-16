import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { CONFIG } from "../config";
import { supabase, type SeatStatus } from "../lib/supabase";

type SeatsContextValue = SeatStatus & {
  loading: boolean;
  live: boolean;
  refresh: () => Promise<void>;
};

const staticStatus: SeatStatus = {
  capacity: CONFIG.capacity,
  available: Math.max(0, CONFIG.capacity - CONFIG.reserved),
  max_per_person: CONFIG.maxPerPerson,
  deposit: CONFIG.deposit,
  is_open: true,
};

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
    const { data, error } = await supabase.rpc("seat_status", {
      p_workshop: CONFIG.workshopId,
    });
    if (!error && data) setStatus(data as SeatStatus);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    refresh();
    const id = setInterval(
      () => document.visibilityState === "visible" && refresh(),
      30_000,
    );
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  return (
    <SeatsContext.Provider
      value={{ ...status, loading, live: !!supabase, refresh }}
    >
      {children}
    </SeatsContext.Provider>
  );
}

export const useSeats = () => useContext(SeatsContext);

export function seatsLabel(
  s: Pick<SeatsContextValue, "available" | "capacity" | "loading" | "is_open">,
) {
  if (s.loading) return "Revisando lugares…";
  if (!s.is_open) return "Registro cerrado";
  return s.available
    ? `Quedan ${s.available} de ${s.capacity} lugares`
    : "Cupo lleno: escribe para entrar a lista de espera";
}
