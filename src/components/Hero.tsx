import { CONFIG, formatMxn, formatShortDate } from "../config";
import { isEarlyBird, seatsLabel, useSeats } from "./Seats";
import { Moths } from "./Moths";

export function Hero() {
  const seats = useSeats();
  const earlyBird = isEarlyBird(seats);
  const facts = [CONFIG.date, CONFIG.time, CONFIG.location];
  return (
    <div className="hero-band">
      <header className="wrap hero">
        <div>
          <p className="kicker">Taller de collage análogo · con {CONFIG.hostName}</p>
          <h1>
            {CONFIG.title.before}
            <em>{CONFIG.title.emphasis}</em>
            {CONFIG.title.after}
          </h1>
          <p className="lead">{CONFIG.intro}</p>
          <ul className="facts">
            {facts.map((f) => (
              <li key={f}>{f}</li>
            ))}
            <li className={earlyBird ? "price early" : "price"}>
              {formatMxn(seats.price)}
              {earlyBird && <small> early bird</small>}
            </li>
          </ul>
          {earlyBird && seats.early_bird_until && (
            <p className="price-note">
              Precio early bird hasta el {formatShortDate(seats.early_bird_until)}. Después,{" "}
              {formatMxn(seats.regular_price)}.
            </p>
          )}
          <div className="hero-cta">
            <a className="btn" href="#reserve">
              Apartar mi lugar
            </a>
            <span className="muted">{seatsLabel(seats)}</span>
          </div>
        </div>
        <figure className="frame">
          <div className="tape" />
          <img
            src={`${import.meta.env.BASE_URL}collage.jpg`}
            width={688}
            height={1142}
            alt="Collage de la tallerista: escena nocturna con árbol seco, amapolas rojas, paloma blanca, mariposas, un búho y un venado"
          />
          <figcaption className="caption">Collage de la tallerista</figcaption>
        </figure>
      </header>
      <Moths count={7} />
    </div>
  );
}