import { CONFIG } from "../config";
import { Flower } from "./Ornaments";

export function Steps() {
  return (
    <section className="band section">
      <div className="wrap">
        <h2>Lo que vamos a hacer</h2>
        <div className="grid3">
          {CONFIG.steps.map((step) => (
            <div className="card" key={step.title}>
              <Flower />
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </div>
          ))}
        </div>
        <ul className="includes">
          {CONFIG.includes.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}