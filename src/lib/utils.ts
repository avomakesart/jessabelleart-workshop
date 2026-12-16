import { CONFIG } from "../config";

export function getAvailableText(available: number | null) {
  return available
    ? `Quedan ${available} de ${CONFIG.cupo} lugares`
    : "Cupo lleno: escribe para entrar a lista de espera";
}
