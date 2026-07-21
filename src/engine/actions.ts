import type {
  GameState,
  Posicion,
  AntojitoCard,
  FieldMonsterSlot,
} from "./types";
import {
  oponenteIdx,
  statsEfectivos,
  puedeInvocacionNormal,
  puedeInvocacionTributo,
  puedeJugarHechizo,
  tributosRequeridos,
  esTurnoSinBatalla,
  revisarGanador,
} from "./selectors";
import { aplicarEfecto, destruirAntojito, robarCartas, type ObjetivoSeleccionado } from "./effects";
import { LIMITE_MANO } from "./state";

export function clone(state: GameState): GameState {
  return structuredClone(state);
}

function log(state: GameState, msg: string) {
  state.log.push(msg);
  if (state.log.length > 200) state.log.shift();
}

// ---------------- Fases ----------------

const ORDEN_FASES = [
  "robo",
  "mantenimiento",
  "principal1",
  "batalla",
  "principal2",
  "final",
] as const;

function reiniciarFlagsMonstruos(state: GameState, jugadorIdx: 0 | 1) {
  const p = state.jugadores[jugadorIdx];
  p.campo.antojitos.forEach((slot) => {
    if (!slot) return;
    slot.yaAtaco = false;
    slot.yaCambioPosicion = false;
    slot.entroEsteTurno = false;
    slot.boostTemporal = { atk: 0, def: 0 };
  });
}

function terminarTurno(state: GameState) {
  reiniciarFlagsMonstruos(state, state.turnoDe);
  const siguiente = oponenteIdx(state.turnoDe);
  state.turnoDe = siguiente;
  state.turno.invocacionesNormales = 0;
  state.turno.invocacionTributoUsada = false;
  state.turno.hechizosJugados = 0;
  state.turno.numeroTurno += 1;
  log(state, `--- Turno de ${state.jugadores[siguiente].nombre} ---`);
}

// Avanza la fase actual siguiendo la secuencia del duelo. Las fases de robo
// y mantenimiento se resuelven automáticamente (no requieren decisiones).
export function avanzarFase(stateIn: GameState): GameState {
  const state = clone(stateIn);
  if (state.ganador) return state;

  if (state.fase === "final") {
    terminarTurno(state);
    state.fase = "robo";
  } else {
    const idx = ORDEN_FASES.indexOf(state.fase);
    state.fase = ORDEN_FASES[idx + 1];
  }

  // Fase de robo: se roba automáticamente 1 carta (salvo la primerísima
  // fase principal1 inicial, que ya se resolvió al repartir la mano).
  if (state.fase === "robo") {
    robarCartas(state, state.turnoDe, 1, state.log);
    if (state.ganador) return state;
    state.fase = "mantenimiento";
  }
  if (state.fase === "mantenimiento") {
    // Nada que resolver por ahora; se avanza directo.
    state.fase = "principal1";
  }
  if (state.fase === "batalla" && esTurnoSinBatalla(state)) {
    log(state, "El primer jugador no puede entrar a fase de batalla en su primer turno.");
    state.fase = "principal2";
  }

  return revisarGanador(state);
}

// ---------------- Invocación ----------------

function crearSlotMonstruo(cardInstanceId: string, jugadorIdx: 0 | 1, state: GameState, posicion: Posicion, bocaAbajo: boolean): FieldMonsterSlot | null {
  const jugador = state.jugadores[jugadorIdx];
  const idxMano = jugador.mano.findIndex((c) => c.instanceId === cardInstanceId);
  if (idxMano === -1) return null;
  const [carta] = jugador.mano.splice(idxMano, 1);
  return {
    card: carta,
    posicion,
    bocaAbajo,
    boostTemporal: { atk: 0, def: 0 },
    yaAtaco: false,
    yaCambioPosicion: false,
    entroEsteTurno: true,
  };
}

export function invocarNormal(
  stateIn: GameState,
  cardInstanceId: string,
  slotIndex: number,
  posicion: Posicion,
  bocaAbajo: boolean
): GameState {
  const state = clone(stateIn);
  const jugadorIdx = state.turnoDe;
  const jugador = state.jugadores[jugadorIdx];
  if (!puedeInvocacionNormal(state)) return state;
  if (jugador.campo.antojitos[slotIndex] !== null) return state;
  const carta = jugador.mano.find((c) => c.instanceId === cardInstanceId);
  if (!carta || carta.def.kind !== "antojito") return state;
  const antojito = carta.def as AntojitoCard;
  if (tributosRequeridos(antojito.nivel) > 0) return state; // requiere tributo
  // No se permiten dos invocaciones boca arriba en ataque el mismo turno.
  if (!bocaAbajo && posicion === "ataque") {
    const yaHayAtaqueBocaArriba = jugador.campo.antojitos.some(
      (s) => s && s.entroEsteTurno && !s.bocaAbajo && s.posicion === "ataque"
    );
    if (yaHayAtaqueBocaArriba) return state;
  }

  const slot = crearSlotMonstruo(cardInstanceId, jugadorIdx, state, posicion, bocaAbajo);
  if (!slot) return state;
  jugador.campo.antojitos[slotIndex] = slot;
  state.turno.invocacionesNormales += 1;
  log(state, `${jugador.nombre} invoca a ${antojito.nombre} ${bocaAbajo ? "boca abajo" : "boca arriba"} en posición de ${posicion}.`);
  if (!bocaAbajo) dispararEfectoInvocacion(state, jugadorIdx, slotIndex);
  return revisarGanador(state);
}

export function invocarTributo(
  stateIn: GameState,
  cardInstanceId: string,
  slotIndex: number,
  posicion: Posicion,
  bocaAbajo: boolean,
  tributoSlots: number[]
): GameState {
  const state = clone(stateIn);
  const jugadorIdx = state.turnoDe;
  const jugador = state.jugadores[jugadorIdx];
  if (!puedeInvocacionTributo(state)) return state;
  if (jugador.campo.antojitos[slotIndex] !== null && !tributoSlots.includes(slotIndex)) return state;
  const carta = jugador.mano.find((c) => c.instanceId === cardInstanceId);
  if (!carta || carta.def.kind !== "antojito") return state;
  const antojito = carta.def as AntojitoCard;
  const requeridos = tributosRequeridos(antojito.nivel);
  if (requeridos === 0) return state;
  if (tributoSlots.length !== requeridos) return state;
  if (tributoSlots.some((i) => !jugador.campo.antojitos[i])) return state;

  // Sacrificar tributos.
  const nombresTributo: string[] = [];
  for (const i of tributoSlots) {
    const s = jugador.campo.antojitos[i];
    if (s) {
      nombresTributo.push(s.card.def.nombre);
      jugador.botePasura.push(s.card);
      jugador.campo.antojitos[i] = null;
    }
  }

  const slot = crearSlotMonstruo(cardInstanceId, jugadorIdx, state, posicion, bocaAbajo);
  if (!slot) return state;
  jugador.campo.antojitos[slotIndex] = slot;
  state.turno.invocacionTributoUsada = true;
  log(
    state,
    `${jugador.nombre} sacrifica ${nombresTributo.join(" y ")} para invocar a ${antojito.nombre}.`
  );
  if (!bocaAbajo) dispararEfectoInvocacion(state, jugadorIdx, slotIndex);
  return revisarGanador(state);
}

function dispararEfectoGiro(state: GameState, jugadorIdx: 0 | 1, slotIndex: number) {
  const slot = state.jugadores[jugadorIdx].campo.antojitos[slotIndex];
  if (!slot) return;
  const antojito = slot.card.def as AntojitoCard;
  if (!antojito.efectoGiro) return;
  log(state, `Efecto de giro: ${antojito.nombre} — ${antojito.efectoGiro.descripcion}`);
  const rivalIdx = oponenteIdx(jugadorIdx);
  let objetivo: ObjetivoSeleccionado | null = null;
  if (antojito.efectoGiro.requiereObjetivo) {
    const rivalSlots = state.jugadores[rivalIdx].campo.antojitos;
    const i = rivalSlots.findIndex((s) => s !== null);
    if (i !== -1) objetivo = { jugadorIdx: rivalIdx, slotIndex: i };
  }
  aplicarEfecto(state, jugadorIdx, antojito.efectoGiro.accion, objetivo, state.log);
}

// Efecto que se activa al invocar (normal o tributo) un antojito boca
// arriba. "invocar_especial" abre una elección pendiente en vez de
// resolverse solo, ya que requiere elegir una carta de la mano.
function dispararEfectoInvocacion(state: GameState, jugadorIdx: 0 | 1, slotIndex: number) {
  const slot = state.jugadores[jugadorIdx].campo.antojitos[slotIndex];
  if (!slot) return;
  const antojito = slot.card.def as AntojitoCard;
  if (!antojito.efectoInvocacion) return;
  log(state, `Efecto de invocación: ${antojito.nombre} — ${antojito.efectoInvocacion.descripcion}`);
  const accion = antojito.efectoInvocacion.accion;
  if (accion.tipo === "invocar_especial") {
    state.invocacionEspecialPendiente = { jugadorIdx, nivelMaximo: accion.nivelMaximo };
  } else {
    aplicarEfecto(state, jugadorIdx, accion, { jugadorIdx, slotIndex }, state.log);
  }
}

// Efecto pasivo de los antojitos que "reaccionan" cada vez que su dueño
// juega o activa una salsa (sinergia del mazo Puras Magias).
function dispararAlJugarSalsa(state: GameState, jugadorIdx: 0 | 1) {
  state.jugadores[jugadorIdx].campo.antojitos.forEach((slot, i) => {
    if (!slot || slot.bocaAbajo) return;
    const antojito = slot.card.def as AntojitoCard;
    if (!antojito.alJugarSalsa) return;
    log(state, `${antojito.nombre} reacciona: ${antojito.alJugarSalsa.descripcion}`);
    aplicarEfecto(state, jugadorIdx, antojito.alJugarSalsa.accion, { jugadorIdx, slotIndex: i }, state.log);
  });
}

export function voltearAntojito(stateIn: GameState, slotIndex: number): GameState {
  const state = clone(stateIn);
  const jugadorIdx = state.turnoDe;
  const jugador = state.jugadores[jugadorIdx];
  const slot = jugador.campo.antojitos[slotIndex];
  if (!slot || !slot.bocaAbajo) return state;
  if (slot.entroEsteTurno && slot.posicion === "ataque") {
    // ya se contó como invocación normal; se permite voltear libremente
  }
  slot.bocaAbajo = false;
  dispararEfectoGiro(state, jugadorIdx, slotIndex);
  return revisarGanador(state);
}

export function cambiarPosicion(stateIn: GameState, slotIndex: number): GameState {
  const state = clone(stateIn);
  const jugadorIdx = state.turnoDe;
  const slot = state.jugadores[jugadorIdx].campo.antojitos[slotIndex];
  if (!slot) return state;
  if (slot.entroEsteTurno || slot.yaCambioPosicion || slot.yaAtaco) return state;
  if (slot.bocaAbajo) return state;
  slot.posicion = slot.posicion === "ataque" ? "defensa" : "ataque";
  slot.yaCambioPosicion = true;
  log(state, `${slot.card.def.nombre} cambia a posición de ${slot.posicion}.`);
  return state;
}

// ---------------- Salsas / Travesuras / Sazones ----------------

export function jugarSalsaDesdeMano(
  stateIn: GameState,
  cardInstanceId: string,
  objetivo: ObjetivoSeleccionado | null
): GameState {
  const state = clone(stateIn);
  const jugadorIdx = state.turnoDe;
  const jugador = state.jugadores[jugadorIdx];
  if (!puedeJugarHechizo(state)) return state;
  const idxMano = jugador.mano.findIndex((c) => c.instanceId === cardInstanceId);
  if (idxMano === -1) return state;
  const carta = jugador.mano[idxMano];
  if (carta.def.kind !== "salsa") return state;
  jugador.mano.splice(idxMano, 1);
  state.turno.hechizosJugados += 1;
  log(state, `${jugador.nombre} activa la salsa ${carta.def.nombre}.`);
  aplicarEfecto(state, jugadorIdx, carta.def.efecto.accion, objetivo, state.log);
  jugador.botePasura.push(carta);
  dispararAlJugarSalsa(state, jugadorIdx);
  return revisarGanador(state);
}

export function ponerCartaBocaAbajo(
  stateIn: GameState,
  cardInstanceId: string,
  zona: "salsa" | "travesura",
  slotIndex: number
): GameState {
  const state = clone(stateIn);
  const jugadorIdx = state.turnoDe;
  const jugador = state.jugadores[jugadorIdx];
  if (state.fase !== "principal1" && state.fase !== "principal2") return state;
  if (zona === "salsa" && !puedeJugarHechizo(state)) return state;
  const zonaArr = zona === "salsa" ? jugador.campo.salsas : jugador.campo.travesuras;
  if (zonaArr[slotIndex] !== null) return state;
  const idxMano = jugador.mano.findIndex((c) => c.instanceId === cardInstanceId);
  if (idxMano === -1) return state;
  const carta = jugador.mano[idxMano];
  const kindEsperado = zona === "salsa" ? "salsa" : "travesura";
  if (carta.def.kind !== kindEsperado) return state;
  jugador.mano.splice(idxMano, 1);
  zonaArr[slotIndex] = { card: carta, bocaAbajo: true };
  if (zona === "salsa") state.turno.hechizosJugados += 1;
  log(state, `${jugador.nombre} coloca una carta boca abajo.`);
  return state;
}

export function activarCartaSet(
  stateIn: GameState,
  jugadorIdx: 0 | 1,
  zona: "salsa" | "travesura",
  slotIndex: number,
  objetivo: ObjetivoSeleccionado | null
): GameState {
  const state = clone(stateIn);
  const jugador = state.jugadores[jugadorIdx];
  const zonaArr = zona === "salsa" ? jugador.campo.salsas : jugador.campo.travesuras;
  const slot = zonaArr[slotIndex];
  if (!slot || !slot.bocaAbajo) return state;
  if (slot.card.def.kind !== "salsa" && slot.card.def.kind !== "travesura") return state;
  const efecto = slot.card.def.efecto;

  // Caso especial: negar un ataque en curso.
  if (efecto.accion.tipo === "negar_ataque") {
    if (!state.batallaPendiente || state.batallaPendiente.cancelada) return state;
    state.batallaPendiente.cancelada = true;
    log(state, `${jugador.nombre} activa ${slot.card.def.nombre} y cancela el ataque.`);
  } else {
    log(state, `${jugador.nombre} activa ${slot.card.def.nombre}.`);
    aplicarEfecto(state, jugadorIdx, efecto.accion, objetivo, state.log);
    if (zona === "salsa") dispararAlJugarSalsa(state, jugadorIdx);
  }

  jugador.botePasura.push(slot.card);
  zonaArr[slotIndex] = null;
  return revisarGanador(state);
}

export function jugarSazon(stateIn: GameState, cardInstanceId: string): GameState {
  const state = clone(stateIn);
  const jugadorIdx = state.turnoDe;
  const jugador = state.jugadores[jugadorIdx];
  if (state.fase !== "principal1" && state.fase !== "principal2") return state;
  const idxMano = jugador.mano.findIndex((c) => c.instanceId === cardInstanceId);
  if (idxMano === -1) return state;
  const carta = jugador.mano[idxMano];
  if (carta.def.kind !== "sazon") return state;

  const hayFuerteEnJuego = state.jugadores.some((p) => p.campo.sazonFuerte !== null);

  if (carta.def.fuerza === "fuerte") {
    if (hayFuerteEnJuego) return state; // ya hay uno, no se puede colocar
    jugador.mano.splice(idxMano, 1);
    // Destruye todos los sazones débiles en juego (ambos lados).
    state.jugadores.forEach((p) => {
      if (p.campo.sazonDebil) {
        p.botePasura.push(p.campo.sazonDebil.card);
        log(state, `${p.campo.sazonDebil.card.def.nombre} es destruido por un encantamiento fuerte.`);
        p.campo.sazonDebil = null;
      }
    });
    jugador.campo.sazonFuerte = { card: carta };
    log(state, `${jugador.nombre} activa el sazón fuerte ${carta.def.nombre}.`);
  } else {
    if (!hayFuerteEnJuego && jugador.campo.sazonDebil) return state; // ya hay uno, no se puede colocar
    jugador.mano.splice(idxMano, 1);
    if (hayFuerteEnJuego) {
      jugador.botePasura.push(carta);
      log(state, `${carta.def.nombre} es destruido de inmediato: ya hay un sazón fuerte en juego.`);
    } else {
      jugador.campo.sazonDebil = { card: carta };
      log(state, `${jugador.nombre} activa el sazón ${carta.def.nombre}.`);
    }
  }
  return state;
}

// ---------------- Batalla ----------------

export function declararAtaque(
  stateIn: GameState,
  atacanteSlot: number,
  objetivoSlot: number | null
): GameState {
  const state = clone(stateIn);
  if (state.fase !== "batalla") return state;
  const jugadorIdx = state.turnoDe;
  const rivalIdx = oponenteIdx(jugadorIdx);
  const atacante = state.jugadores[jugadorIdx].campo.antojitos[atacanteSlot];
  if (!atacante) return state;
  if (atacante.bocaAbajo || atacante.posicion !== "ataque" || atacante.yaAtaco) return state;

  const rivalTieneAntojitos = state.jugadores[rivalIdx].campo.antojitos.some((s) => s !== null);
  if (objetivoSlot === null && rivalTieneAntojitos) return state; // no puede ir directo si hay defensores
  if (objetivoSlot !== null && !state.jugadores[rivalIdx].campo.antojitos[objetivoSlot]) return state;

  state.batallaPendiente = { atacanteSlot, objetivoSlot, cancelada: false };
  const nombreObjetivo =
    objetivoSlot === null
      ? "directamente al jugador"
      : state.jugadores[rivalIdx].campo.antojitos[objetivoSlot]!.card.def.nombre;
  log(state, `${state.jugadores[jugadorIdx].nombre} declara ataque de ${atacante.card.def.nombre} contra ${nombreObjetivo}.`);
  return state;
}

export function resolverBatallaPendiente(stateIn: GameState): GameState {
  const state = clone(stateIn);
  const pendiente = state.batallaPendiente;
  if (!pendiente) return state;
  const jugadorIdx = state.turnoDe;
  const rivalIdx = oponenteIdx(jugadorIdx);
  const jugador = state.jugadores[jugadorIdx];
  const rival = state.jugadores[rivalIdx];
  const atacante = jugador.campo.antojitos[pendiente.atacanteSlot];

  if (!atacante) {
    state.batallaPendiente = null;
    return state;
  }

  if (pendiente.cancelada) {
    log(state, `El ataque de ${atacante.card.def.nombre} fue cancelado.`);
    atacante.yaAtaco = true;
    state.batallaPendiente = null;
    return revisarGanador(state);
  }

  atacante.yaAtaco = true;
  atacante.yaCambioPosicion = true;
  const statsAtacante = statsEfectivos(state, jugadorIdx, atacante);

  if (pendiente.objetivoSlot === null) {
    rival.puntosSabor -= statsAtacante.atk;
    log(state, `Daño directo: ${rival.nombre} pierde ${statsAtacante.atk} puntos de sabor.`);
    state.batallaPendiente = null;
    return revisarGanador(state);
  }

  const defensor = rival.campo.antojitos[pendiente.objetivoSlot];
  if (!defensor) {
    state.batallaPendiente = null;
    return revisarGanador(state);
  }

  if (defensor.bocaAbajo) {
    defensor.bocaAbajo = false;
    dispararEfectoGiro(state, rivalIdx, pendiente.objetivoSlot);
  }

  const statsDefensor = statsEfectivos(state, rivalIdx, defensor);

  if (defensor.posicion === "ataque") {
    if (statsAtacante.atk > statsDefensor.atk) {
      const dif = statsAtacante.atk - statsDefensor.atk;
      destruirAntojito(state, rivalIdx, pendiente.objetivoSlot, state.log);
      rival.puntosSabor -= dif;
      log(state, `${rival.nombre} pierde ${dif} puntos de sabor.`);
    } else if (statsAtacante.atk === statsDefensor.atk) {
      destruirAntojito(state, rivalIdx, pendiente.objetivoSlot, state.log);
      destruirAntojito(state, jugadorIdx, pendiente.atacanteSlot, state.log);
      log(state, `Empate de batalla: ambos antojitos se destruyen.`);
    } else {
      const dif = statsDefensor.atk - statsAtacante.atk;
      destruirAntojito(state, jugadorIdx, pendiente.atacanteSlot, state.log);
      jugador.puntosSabor -= dif;
      log(state, `${jugador.nombre} pierde ${dif} puntos de sabor.`);
    }
  } else {
    // Defensor en posición de defensa.
    if (statsAtacante.atk > statsDefensor.def) {
      destruirAntojito(state, rivalIdx, pendiente.objetivoSlot, state.log);
      log(state, `${defensor.card.def.nombre} es destruido, sin daño a los puntos de sabor.`);
    } else if (statsAtacante.atk === statsDefensor.def) {
      log(state, `Ningún antojito es destruido.`);
    } else {
      const dif = statsDefensor.def - statsAtacante.atk;
      jugador.puntosSabor -= dif;
      log(state, `${jugador.nombre} pierde ${dif} puntos de sabor por el rebote de defensa.`);
    }
  }

  state.batallaPendiente = null;
  return revisarGanador(state);
}

// ---------------- Mano / descarte ----------------

export function descartarCarta(stateIn: GameState, jugadorIdx: 0 | 1, cardInstanceId: string): GameState {
  const state = clone(stateIn);
  const jugador = state.jugadores[jugadorIdx];
  const idx = jugador.mano.findIndex((c) => c.instanceId === cardInstanceId);
  if (idx === -1) return state;
  const [carta] = jugador.mano.splice(idx, 1);
  jugador.botePasura.push(carta);
  log(state, `${jugador.nombre} descarta ${carta.def.nombre} (límite de mano).`);
  return state;
}

export function necesitaDescartar(state: GameState, jugadorIdx: 0 | 1): boolean {
  return state.fase === "final" && state.jugadores[jugadorIdx].mano.length > LIMITE_MANO;
}

// ---------------- Invocación especial (sinergia Mascotas) ----------------

// Resuelve una invocación especial gratuita pendiente. Pasar
// cardInstanceId=null para declinarla. La carta elegida entra siempre boca
// arriba en posición de defensa, sin costar invocación normal ni tributo.
export function resolverInvocacionEspecial(
  stateIn: GameState,
  cardInstanceId: string | null
): GameState {
  const state = clone(stateIn);
  const pendiente = state.invocacionEspecialPendiente;
  if (!pendiente) return state;
  const jugador = state.jugadores[pendiente.jugadorIdx];

  if (!cardInstanceId) {
    state.invocacionEspecialPendiente = null;
    log(state, `${jugador.nombre} decide no invocar especialmente ninguna mascota.`);
    return state;
  }

  // Si la carta elegida no es válida, la invocación especial sigue
  // pendiente en vez de perderse (un clic inválido no debe cancelarla).
  const idxMano = jugador.mano.findIndex((c) => c.instanceId === cardInstanceId);
  if (idxMano === -1) return state;
  const carta = jugador.mano[idxMano];
  if (carta.def.kind !== "antojito" || carta.def.nivel > pendiente.nivelMaximo) return state;
  const slotLibre = jugador.campo.antojitos.findIndex((s) => s === null);
  if (slotLibre === -1) return state;

  state.invocacionEspecialPendiente = null;
  jugador.mano.splice(idxMano, 1);
  jugador.campo.antojitos[slotLibre] = {
    card: carta,
    posicion: "defensa",
    bocaAbajo: false,
    boostTemporal: { atk: 0, def: 0 },
    yaAtaco: false,
    yaCambioPosicion: false,
    entroEsteTurno: true,
  };
  log(state, `${jugador.nombre} invoca especialmente a ${carta.def.nombre}.`);
  dispararEfectoInvocacion(state, pendiente.jugadorIdx, slotLibre);
  return revisarGanador(state);
}
