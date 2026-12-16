import { CONFIG } from "../config";

export function Faq() {
  return (
    <section className="section wrap">
      <h2>Preguntas</h2>
      <div className="faq-list">
        {CONFIG.faqs.map((f) => (
          <details key={f.q}>
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
