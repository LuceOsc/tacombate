import type { DeckList, GameState, PlayerState } from "./types";
import { buildDeck } from "./deck";

export const PUNTOS_SABOR_INICIALES = 8000;
export const MANO_INICIAL = 5;
export const LIMITE_MANO = 6;
export const NUM_SLOTS_ANTOJITOS = 6;
export const NUM_SLOTS_SALSAS = 3;
export const NUM_SLOTS_TRAVESURAS = 3;

function emptyField() {
  return {
    antojitos: Array(NUM_SLOTS_ANTOJITOS).fill(null),
    salsas: Array(NUM_SLOTS_SALSAS).fill(null),
    travesuras: Array(NUM_SLOTS_TRAVESURAS).fill(null),
    sazonFuerte: null,
    sazonDebil: null,
  };
}

function createPlayer(
  id: "A" | "B",
  nombre: string,
  esIA: boolean,
  mazo: DeckList
): PlayerState {
  const libreria = buildDeck(mazo);
  const mano = libreria.splice(0, MANO_INICIAL);
  return {
    id,
    nombre,
    puntosSabor: PUNTOS_SABOR_INICIALES,
    mano,
    libreria,
    botePasura: [],
    campo: emptyField(),
    esIA,
  };
}

export function createInitialState(
  nombreA: string,
  nombreB: string,
  bIsAI: boolean,
  mazoA: DeckList,
  mazoB: DeckList
): GameState {
  const jugadorA = createPlayer("A", nombreA, false, mazoA);
  const jugadorB = createPlayer("B", nombreB, bIsAI, mazoB);
  const primerJugador: 0 | 1 = Math.random() < 0.5 ? 0 : 1;

  return {
    jugadores: [jugadorA, jugadorB],
    turnoDe: primerJugador,
    primerJugador,
    fase: "principal1",
    turno: {
      invocacionesNormales: 0,
      invocacionTributoUsada: false,
      hechizosJugados: 0,
      numeroTurno: 1,
    },
    log: [
      `${primerJugador === 0 ? nombreA : nombreB} empieza el duelo.`,
    ],
    ganador: null,
    seleccion: { pendiente: null },
    batallaPendiente: null,
    invocacionEspecialPendiente: null,
  };
}
