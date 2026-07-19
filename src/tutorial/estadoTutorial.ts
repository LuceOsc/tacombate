import type { CardInstance, GameState, PlayerField as CampoJugador, PlayerState } from "../engine/types";
import { getCardById } from "../data/cards";
import { nextId } from "../engine/rng";

const MANO_INICIAL = 5;
const PUNTOS_SABOR_TUTORIAL = 4000;

function campoVacio(): CampoJugador {
  return {
    antojitos: Array(6).fill(null),
    salsas: Array(3).fill(null),
    travesuras: Array(3).fill(null),
    sazonFuerte: null,
    sazonDebil: null,
  };
}

function instancias(ids: string[]): CardInstance[] {
  return ids.map((id) => ({ instanceId: nextId("tut"), def: getCardById(id) }));
}

// Mazo del jugador humano: SIN barajar, para que el tutorial sea siempre
// predecible. Las primeras 5 cartas son exactamente su mano inicial y están
// elegidas para enseñar, en orden: invocar, atacar, hechizo y trampa.
const MAZO_HUMANO = [
  "ant-02", // Taquito Novato -- invocar
  "sal-03", // Salsa de Chile Habanero -- hechizo de daño directo
  "tra-01", // Trampa del Comal Caliente -- trampa
  "ant-04", // Elotero Madrugador -- segundo antojito
  "saz-03", // Toque Casero -- sazón
  "ant-01",
  "ant-03",
  "ant-05",
  "sal-04",
  "ant-06",
  "ant-07",
  "sal-05",
  "tra-04",
  "ant-08",
  "ant-10",
  "ant-11",
  "ant-12",
];

// Mazo de la IA "Tutor": solo antojitos pequeños, sin remoción ni daño
// directo, para que el jugador nuevo pueda ganar con comodidad mientras
// practica.
const MAZO_TUTOR = [
  "ant-01",
  "ant-03",
  "ant-05",
  "ant-04",
  "ant-07",
  "ant-01",
  "ant-03",
  "ant-05",
  "ant-06",
  "ant-08",
  "ant-02",
  "ant-04",
  "ant-07",
  "ant-01",
  "ant-03",
  "ant-05",
  "ant-06",
];

function crearJugadorTutorial(id: "A" | "B", nombre: string, esIA: boolean, ids: string[]): PlayerState {
  const libreria = instancias(ids);
  const mano = libreria.splice(0, MANO_INICIAL);
  return {
    id,
    nombre,
    puntosSabor: PUNTOS_SABOR_TUTORIAL,
    mano,
    libreria,
    botePasura: [],
    campo: campoVacio(),
    esIA,
  };
}

// Crea un estado de duelo especial para el tutorial: mazos fijos (no
// barajados) y la IA siempre empieza, para que el jugador nunca tope con la
// restricción de "sin batalla en el primer turno" en su propio turno.
export function crearEstadoTutorial(): GameState {
  const jugadorA = crearJugadorTutorial("A", "Jugador", false, MAZO_HUMANO);
  const jugadorB = crearJugadorTutorial("B", "IA Tutor", true, MAZO_TUTOR);

  return {
    jugadores: [jugadorA, jugadorB],
    turnoDe: 1,
    primerJugador: 1,
    fase: "principal1",
    turno: {
      invocacionesNormales: 0,
      invocacionTributoUsada: false,
      hechizosJugados: 0,
      numeroTurno: 1,
    },
    log: ["IA Tutor empieza el duelo de práctica."],
    ganador: null,
    seleccion: { pendiente: null },
    batallaPendiente: null,
    invocacionEspecialPendiente: null,
  };
}
