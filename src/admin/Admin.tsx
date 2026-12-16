import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { CONFIG, formatMxn } from "../config";
import { supabase } from "../lib/supabase";
import "./admin.css";

type Status = "pending" | "confirmed" | "cancelled";
type DisplayStatus = Status | "expired";
type Filter = DisplayStatus | "all";

type Registration = {
  id: string;
  ref: string;
  full_name: string;
  whatsapp: string;
  email: string | null;
  seats: number;
  note: string | null;
  amount: number;
  status: Status;
  created_at: string;
  updated_at: string;
};

type Workshop = {
  id: string;
  name: string;
  capacity: number;
  regular_price: number;
  early_bird_price: number | null;
  early_bird_until: string | null;
  max_per_person: number;
  hold_hours: number;
  is_open: boolean;
};

// UI copy stays in Spanish.
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "Todos" },
  { key: "pending", label: "Pendientes" },
  { key: "confirmed", label: "Confirmados" },
  { key: "expired", label: "Vencidos" },
  { key: "cancelled", label: "Cancelados" },
];

const STATUS_LABELS: Record<DisplayStatus, string> = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  expired: "Vencido",
  cancelled: "Cancelado",
};

const dateFormat = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const money = (v: number) => `$${v.toLocaleString("es-MX")}`;
const firstName = (name: string) => name.split(" ")[0];

function whatsappLink(phone: string, text: string) {
  const number = phone.length === 10 ? "52" + phone : phone; // assume MX for 10-digit numbers
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

export default function Admin() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!supabase) return setReady(true);
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (!supabase)
    return (
      <Shell>
        <p className="a-message">Falta configurar Supabase (VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY).</p>
      </Shell>
    );
  if (!ready)
    return (
      <Shell>
        <p className="a-message">Cargando…</p>
      </Shell>
    );
  return session ? <Dashboard email={session.user.email ?? ""} /> : <Login />;
}

function Shell({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="a-root">
      <header className="a-top">
        <div className="a-brand">
          <a href="/">Taller de collage</a> <span>· administración</span>
        </div>
        {right}
      </header>
      <main className="a-main">{children}</main>
    </div>
  );
}

function Login() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setState("sending");
    const { error } = await supabase!.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { shouldCreateUser: false, emailRedirectTo: `${location.origin}/admin` },
    });
    setState(error ? "error" : "sent");
  }

  return (
    <Shell>
      <form className="a-login" onSubmit={handleSubmit}>
        <h1>Entrar</h1>
        {state === "sent" ? (
          <p>
            Te mandamos un enlace a <b>{email}</b>. Ábrelo en este mismo dispositivo para entrar.
          </p>
        ) : (
          <>
            <label>
              <span>Correo</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            </label>
            <button className="btn full" disabled={state === "sending"}>
              {state === "sending" ? "Enviando…" : "Enviarme enlace de acceso"}
            </button>
            {state === "error" && <p className="a-error">No se pudo enviar. Revisa que el correo tenga acceso.</p>}
          </>
        )}
      </form>
    </Shell>
  );
}

function Dashboard({ email }: { email: string }) {
  const sb = supabase!;
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [workshops, setWorkshops] = useState<Workshop[]>([]);
  const [workshopId, setWorkshopId] = useState<string>(CONFIG.workshopId);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [filter, setFilter] = useState<Filter>("pending");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [showSettings, setShowSettings] = useState(false);

  const workshop = workshops.find((w) => w.id === workshopId);

  const load = useCallback(async () => {
    const [w, r] = await Promise.all([
      sb.from("workshops").select("*").order("id"),
      sb.from("registrations").select("*").eq("workshop_id", workshopId).order("created_at", { ascending: false }),
    ]);
    if (w.error || r.error) return setError("No se pudieron cargar los datos.");
    setError("");
    setWorkshops(w.data as Workshop[]);
    setRegistrations(r.data as Registration[]);
  }, [sb, workshopId]);

  useEffect(() => {
    sb.rpc("is_admin").then(({ data }) => setIsAdmin(data === true));
  }, [sb]);

  useEffect(() => {
    if (!isAdmin) return;
    load();
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    const id = setInterval(() => document.visibilityState === "visible" && load(), 60_000);
    return () => {
      window.removeEventListener("focus", onFocus);
      clearInterval(id);
    };
  }, [isAdmin, load]);

  /** Pending registrations past the hold window are shown as expired (they no longer take seats). */
  const displayStatus = useCallback(
    (r: Registration): DisplayStatus => {
      if (r.status !== "pending" || !workshop) return r.status;
      const expiresAt = new Date(r.created_at).getTime() + workshop.hold_hours * 3600_000;
      return Date.now() > expiresAt ? "expired" : "pending";
    },
    [workshop],
  );

  const stats = useMemo(() => {
    const s = { confirmed: 0, pending: 0, expired: 0, cancelled: 0, collected: 0, outstanding: 0 };
    for (const r of registrations) {
      const status = displayStatus(r);
      s[status] += r.seats;
      if (status === "confirmed") s.collected += r.amount;
      if (status === "pending") s.outstanding += r.amount;
    }
    return s;
  }, [registrations, displayStatus]);

  const counts = useMemo(() => {
    const c: Partial<Record<Filter, number>> = { all: registrations.length };
    for (const r of registrations) {
      const status = displayStatus(r);
      c[status] = (c[status] ?? 0) + 1;
    }
    return c;
  }, [registrations, displayStatus]);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return registrations.filter(
      (r) =>
        (filter === "all" || displayStatus(r) === filter) &&
        (!term || [r.full_name, r.ref, r.whatsapp, r.email ?? ""].some((x) => x.toLowerCase().includes(term))),
    );
  }, [registrations, filter, query, displayStatus]);

  async function setStatus(r: Registration, status: Status) {
    setBusyId(r.id);
    const previous = registrations;
    setRegistrations((list) => list.map((x) => (x.id === r.id ? { ...x, status } : x))); // optimistic
    const { error } = await sb.from("registrations").update({ status }).eq("id", r.id);
    setBusyId(null);
    if (error) {
      setRegistrations(previous);
      setError("No se pudo guardar el cambio.");
    }
  }

  function downloadCsv() {
    const columns = ["ref", "full_name", "whatsapp", "email", "seats", "amount", "status", "note", "created_at"] as const;
    const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = registrations.map((r) =>
      columns.map((c) => escape(c === "status" ? displayStatus(r) : r[c])).join(","),
    );
    const blob = new Blob(["﻿" + [columns.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
    const link = Object.assign(document.createElement("a"), {
      href: URL.createObjectURL(blob),
      download: `registrations-${workshopId}.csv`,
    });
    link.click();
    URL.revokeObjectURL(link.href);
  }

  const account = (
    <div className="a-account">
      <span>{email}</span>
      <button className="a-ghost" onClick={() => sb.auth.signOut()}>
        Salir
      </button>
    </div>
  );

  if (isAdmin === null)
    return (
      <Shell right={account}>
        <p className="a-message">Verificando acceso…</p>
      </Shell>
    );
  if (!isAdmin)
    return (
      <Shell right={account}>
        <p className="a-message">Esta cuenta no tiene acceso al panel.</p>
      </Shell>
    );

  const available = workshop ? Math.max(0, workshop.capacity - stats.confirmed - stats.pending) : 0;

  return (
    <Shell right={account}>
      <div className="a-head">
        <div>
          {workshops.length > 1 ? (
            <select className="a-select" value={workshopId} onChange={(e) => setWorkshopId(e.target.value)}>
              {workshops.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          ) : (
            <h1>{workshop?.name ?? "Taller"}</h1>
          )}
          {workshop && !workshop.is_open && <span className="a-badge cancelled">Registro cerrado</span>}
          {workshop?.early_bird_price != null &&
            workshop.early_bird_until &&
            Date.now() < new Date(workshop.early_bird_until).getTime() && (
              <span className="a-badge pending">
                Early bird {money(workshop.early_bird_price)} hasta {dateFormat.format(new Date(workshop.early_bird_until))}
              </span>
            )}
        </div>
        <div className="a-actions">
          <button className="a-ghost" onClick={load}>
            Actualizar
          </button>
          <button className="a-ghost" onClick={downloadCsv} disabled={!registrations.length}>
            Descargar CSV
          </button>
          <button className="a-ghost" onClick={() => setShowSettings((v) => !v)} aria-expanded={showSettings}>
            Ajustes
          </button>
        </div>
      </div>

      {workshop && showSettings && <Settings workshop={workshop} onSaved={load} />}

      {workshop && (
        <section className="a-stats">
          <Stat value={`${stats.confirmed}`} total={workshop.capacity} label="lugares confirmados" accent />
          <Stat value={`${stats.pending}`} label="por confirmar" />
          <Stat value={`${available}`} label="libres" />
          <Stat value={money(stats.collected)} label={`cobrado · ${money(stats.outstanding)} por cobrar`} />
          <div className="a-bar" aria-hidden="true">
            <i style={{ width: `${(stats.confirmed / workshop.capacity) * 100}%` }} className="confirmed" />
            <i style={{ width: `${(stats.pending / workshop.capacity) * 100}%` }} className="pending" />
          </div>
        </section>
      )}

      {error && <p className="a-error">{error}</p>}

      <div className="a-tools">
        <div className="a-chips" role="tablist">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              role="tab"
              aria-selected={filter === f.key}
              className={filter === f.key ? "on" : ""}
              onClick={() => setFilter(f.key)}
            >
              {f.label} <span>{counts[f.key] ?? 0}</span>
            </button>
          ))}
        </div>
        <input
          className="a-search"
          placeholder="Buscar nombre, código o teléfono"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {visible.length === 0 ? (
        <p className="a-empty">{registrations.length ? "Nada con este filtro." : "Todavía no hay registros."}</p>
      ) : (
        <ul className="a-list">
          {visible.map((r) => {
            const status = displayStatus(r);
            const busy = busyId === r.id;
            return (
              <li key={r.id} className={`a-item ${status}`}>
                <div className="a-info">
                  <div className="a-name">
                    <b>{r.full_name}</b> <span className={`a-badge ${status}`}>{STATUS_LABELS[status]}</span>
                  </div>
                  <div className="a-meta">
                    <code>{r.ref}</code> · {r.seats} {r.seats === 1 ? "lugar" : "lugares"} · {formatMxn(r.amount)} ·{" "}
                    {dateFormat.format(new Date(r.created_at))}
                  </div>
                  <div className="a-meta">
                    {r.whatsapp}
                    {r.email && <> · {r.email}</>}
                  </div>
                  {r.note && <p className="a-note">{r.note}</p>}
                </div>
                <div className="a-buttons">
                  {status !== "confirmed" && status !== "cancelled" && (
                    <button className="btn" disabled={busy} onClick={() => setStatus(r, "confirmed")}>
                      Confirmar pago
                    </button>
                  )}
                  {status === "confirmed" ? (
                    <a
                      className="a-ghost"
                      target="_blank"
                      rel="noreferrer"
                      href={whatsappLink(
                        r.whatsapp,
                        `Hola ${firstName(r.full_name)}, ¡recibí tu pago! Tu lugar para el taller de collage (${CONFIG.date}, ${CONFIG.time}) está confirmado. Código: ${r.ref}. ¡Nos vemos!`,
                      )}
                    >
                      Avisar por WhatsApp
                    </a>
                  ) : (
                    <a
                      className="a-ghost"
                      target="_blank"
                      rel="noreferrer"
                      href={whatsappLink(
                        r.whatsapp,
                        `Hola ${firstName(r.full_name)}, te escribo por tu registro ${r.ref} al taller de collage.`,
                      )}
                    >
                      WhatsApp
                    </a>
                  )}
                  {status === "cancelled" ? (
                    <button className="a-ghost" disabled={busy} onClick={() => setStatus(r, "pending")}>
                      Reactivar
                    </button>
                  ) : (
                    <button
                      className="a-ghost danger"
                      disabled={busy}
                      onClick={() => {
                        if (confirmCancelId !== r.id) return setConfirmCancelId(r.id);
                        setConfirmCancelId(null);
                        setStatus(r, "cancelled");
                      }}
                      onBlur={() => setConfirmCancelId((id) => (id === r.id ? null : id))}
                    >
                      {confirmCancelId === r.id ? "¿Seguro? Sí, cancelar" : "Cancelar"}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Shell>
  );
}

function Stat({ value, total, label, accent }: { value: string; total?: number; label: string; accent?: boolean }) {
  return (
    <div className={`a-stat${accent ? " accent" : ""}`}>
      <b>
        {value}
        {total !== undefined && <small> / {total}</small>}
      </b>
      <span>{label}</span>
    </div>
  );
}

/** ISO timestamp → value for <input type="datetime-local"> in the browser's timezone. */
function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function Settings({ workshop, onSaved }: { workshop: Workshop; onSaved: () => void }) {
  const [draft, setDraft] = useState(workshop);
  const [earlyBirdInput, setEarlyBirdInput] = useState(toLocalInput(workshop.early_bird_until));
  const [message, setMessage] = useState("");
  useEffect(() => {
    setDraft(workshop);
    setEarlyBirdInput(toLocalInput(workshop.early_bird_until));
  }, [workshop]);

  const bindNumber = (field: keyof Workshop) => (e: { target: { value: string } }) =>
    setDraft((d) => ({ ...d, [field]: Math.max(0, Number(e.target.value) || 0) }));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (draft.early_bird_price !== null && draft.early_bird_price >= draft.regular_price) {
      return setMessage("El precio early bird debe ser menor al precio normal.");
    }
    setMessage("Guardando…");
    const { error } = await supabase!
      .from("workshops")
      .update({
        capacity: Math.max(1, draft.capacity),
        regular_price: draft.regular_price,
        early_bird_price: draft.early_bird_price,
        early_bird_until: earlyBirdInput ? new Date(earlyBirdInput).toISOString() : null,
        max_per_person: Math.max(1, draft.max_per_person),
        hold_hours: Math.max(1, draft.hold_hours),
        is_open: draft.is_open,
      })
      .eq("id", workshop.id);
    setMessage(error ? "No se pudo guardar." : "Guardado.");
    if (!error) onSaved();
  }

  return (
    <form className="a-settings" onSubmit={handleSubmit}>
      <label>
        <span>Precio normal (MXN)</span>
        <input type="number" min={0} value={draft.regular_price} onChange={bindNumber("regular_price")} />
      </label>
      <label>
        <span>Precio early bird (MXN, vacío = sin early bird)</span>
        <input
          type="number"
          min={0}
          value={draft.early_bird_price ?? ""}
          onChange={(e) =>
            setDraft((d) => ({ ...d, early_bird_price: e.target.value === "" ? null : Math.max(0, Number(e.target.value)) }))
          }
        />
      </label>
      <label>
        <span>Early bird hasta</span>
        <input type="datetime-local" value={earlyBirdInput} onChange={(e) => setEarlyBirdInput(e.target.value)} />
      </label>
      <label>
        <span>Cupo total</span>
        <input type="number" min={1} value={draft.capacity} onChange={bindNumber("capacity")} />
      </label>
      <label>
        <span>Máx. lugares por persona</span>
        <input type="number" min={1} value={draft.max_per_person} onChange={bindNumber("max_per_person")} />
      </label>
      <label>
        <span>Horas para pagar</span>
        <input type="number" min={1} value={draft.hold_hours} onChange={bindNumber("hold_hours")} />
      </label>
      <label className="a-switch">
        <input
          type="checkbox"
          checked={draft.is_open}
          onChange={(e) => setDraft((d) => ({ ...d, is_open: e.target.checked }))}
        />
        <span>Registro abierto</span>
      </label>
      <div className="a-save">
        <button className="btn">Guardar ajustes</button>
        <span className="a-inline-message">{message}</span>
      </div>
    </form>
  );
}