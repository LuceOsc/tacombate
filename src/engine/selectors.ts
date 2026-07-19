import type {
  GameState,
  PlayerState,
  FieldMonsterSlot,
  AntojitoCard,
} from "./types";

export function oponenteIdx(idx: 0 | 1): 0 | 1 {
  return idx === 0 ? 1 : 0;
}

export function jugadorActual(state: GameState): PlayerState {
  return state.jugadores[state.turnoDe];
}

export function jugadorRival(state: GameState): PlayerState {
  return state.jugadores[oponenteIdx(state.turnoDe)];
}

// Calcula ATK/DEF efectivos de un antojito en campo, sumando el boost
// temporal (hechizos/trampas de este turno) y las auras de sazones activas.
export function statsEfectivos(
  state: GameState,
  playerIdx: 0 | 1,
  slot: FieldMonsterSlot
): { atk: number; def: number } {
  const base = slot.card.def as AntojitoCard;
  let atk = base.atk + slot.boostTemporal.atk;
  let def = base.def + slot.boostTemporal.def;

  for (let i = 0; i < state.jugadores.length; i++) {
    const p = state.jugadores[i];
    if (p.campo.sazonFuerte) {
      const s = p.campo.sazonFuerte.card.def;
      if (s.kind === "sazon") {
        atk += s.auraBoost.atk;
        def += s.auraBoost.def;
      }
    }
  }
  const propio = state.jugadores[playerIdx];
  if (propio.campo.sazonDebil) {
    const s = propio.campo.sazonDebil.card.def;
    if (s.kind === "sazon") {
      atk += s.auraBoost.atk;
      def += s.auraBoost.def;
    }
  }
  return { atk: Math.max(0, atk), def: Math.max(0, def) };
}

export function campoAntojitosLibres(p: PlayerState): number {
  return p.campo.antojitos.filter((s) => s === null).length;
}

export function puedeInvocacionNormal(state: GameState): boolean {
  return (
    state.fase === "principal1" || state.fase === "principal2"
  ) && state.turno.invocacionesNormales < 2 && !state.turno.invocacionTributoUsada;
}

export function puedeInvocacionTributo(state: GameState): boolean {
  return (
    (state.fase === "principal1" || state.fase === "principal2") &&
    !state.turno.invocacionTributoUsada &&
    state.turno.invocacionesNormales === 0
  );
}

export const MAX_HECHIZOS_POR_TURNO = 3;

// Regla original: "hasta 3 hechizos por turno" cuenta tanto los jugados
// boca arriba directo de la mano como los puestos boca abajo (set).
export function puedeJugarHechizo(state: GameState): boolean {
  return (
    (state.fase === "principal1" || state.fase === "principal2") &&
    state.turno.hechizosJugados < MAX_HECHIZOS_POR_TURNO
  );
}

export function tributosRequeridos(nivel: number): number {
  if (nivel >= 7) return 2;
  if (nivel >= 5) return 1;
  return 0;
}

export function esTurnoSinBatalla(state: GameState): boolean {
  return state.turno.numeroTurno === 1 && state.turnoDe === state.primerJugador;
}

export function revisarGanador(state: GameState): GameState {
  const [a, b] = state.jugadores;
  if (a.puntosSabor <= 0 && b.puntosSabor <= 0) {
    return { ...state, ganador: "empate" };
  }
  if (a.puntosSabor <= 0) return { ...state, ganador: "B" };
  if (b.puntosSabor <= 0) return { ...state, ganador: "A" };
  return state;
}
