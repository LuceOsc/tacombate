import type { DeckList, GameState } from "../engine/types";

const CLAVE = "tacombate_partida_v1";

export interface PartidaGuardada {
  nombreA: string;
  nombreB: string;
  vsIA: boolean;
  mazoA?: DeckList;
  mazoB?: DeckList;
  tutorial: boolean;
  gameState: GameState;
}

export function guardarPartida(partida: PartidaGuardada): void {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(partida));
  } catch {
    // Almacenamiento no disponible (modo privado, cuota excedida, etc.) — se ignora.
  }
}

export function cargarPartida(): PartidaGuardada | null {
  try {
    const crudo = localStorage.getItem(CLAVE);
    if (!crudo) return null;
    return JSON.parse(crudo) as PartidaGuardada;
  } catch {
    return null;
  }
}

export function borrarPartida(): void {
  try {
    localStorage.removeItem(CLAVE);
  } catch {
    // Ignorado.
  }
}
