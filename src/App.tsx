import { Hero } from "./components/Hero";
import { Steps } from "./components/Steps";
import { Reserve } from "./components/Reserve";
import { Faq } from "./components/Faq";
import { CONFIG } from "./config";
import { SeatsProvider } from "./components/Seats";

export default function App() {
  return (
    <SeatsProvider>
      <Hero />
      <Steps />
      <Reserve />
      <Faq />
      <footer className="wrap footer">
        <p>
          Taller de collage con {CONFIG.hostName} · {CONFIG.location}
        </p>
      </footer>
    </SeatsProvider>
  );
}