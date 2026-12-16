import { CONFIG, formatMxn } from "../config";
import { seatsLabel, useSeats } from "./Seats";
import { Moths } from "./Moths";

export function Hero() {
  const seats = useSeats();
  const facts = [CONFIG.date, CONFIG.time, CONFIG.location, formatMxn(CONFIG.price)];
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
          </ul>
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