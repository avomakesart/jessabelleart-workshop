import { useState } from "react";
import { CONFIG, formatClabe, formatMxn } from "../config";

export type Registration = {
  workshopId: string;
  name: string;
  phone: string;
  email: string;
  seats: number;
  note: string;
  ref: string;
  amount: number;
};

function CopyButton({ value }: { value: string }) {
  const [label, setLabel] = useState("Copiar");
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setLabel("Copiado");
      setTimeout(() => setLabel("Copiar"), 1600);
    } catch {
      setLabel("Selecciona y copia");
    }
  }
  return (
    <button type="button" className={`copy${label === "Copiado" ? " ok" : ""}`} onClick={copy}>
      {label}
    </button>
  );
}

function Row({ label, value, copy }: { label: string; value: string; copy?: string }) {
  return (
    <div className="row">
      <div>
        <small>{label}</small>
        <b>{value}</b>
      </div>
      {copy && <CopyButton value={copy} />}
    </div>
  );
}

export function Ticket({ registration: r, onReset }: { registration: Registration; onReset: () => void }) {
  const message = [
    `Hola ${CONFIG.hostName}, aparté lugar para el taller de collage.`,
    "",
    `Nombre: ${r.name}`,
    `WhatsApp: ${r.phone}`,
    r.email ? `Correo: ${r.email}` : null,
    `Lugares: ${r.seats}`,
    `Monto: ${formatMxn(r.amount)}`,
    `Referencia: ${r.ref}`,
    r.note ? `Nota: ${r.note}` : null,
    "",
    "Adjunto mi comprobante 👇",
  ]
    .filter((line) => line !== null)
    .join("\n");
  const whatsappUrl = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(message)}`;

  return (
    <div className="ticket">
      <h3>¡Casi listo, {r.name.split(" ")[0]}!</h3>
      <p style={{ margin: 0 }}>Tu código de referencia:</p>
      <div className="ref">{r.ref}</div>
      <Row label="Monto a transferir" value={formatMxn(r.amount)} copy={String(r.amount)} />
      <Row label="CLABE · Nu México" value={formatClabe(CONFIG.clabe)} copy={CONFIG.clabe} />
      <Row label="Titular" value={CONFIG.accountHolder} />
      <Row label="Concepto" value={r.ref} copy={r.ref} />
      <a className="btn full" href={whatsappUrl} target="_blank" rel="noreferrer">
        Enviar comprobante por WhatsApp
      </a>
      <p className="note">Si el botón no abre WhatsApp, manda tu comprobante y tu código al +{CONFIG.whatsapp}.</p>
      <button className="link" type="button" onClick={onReset}>
        Registrar a otra persona
      </button>
    </div>
  );
}