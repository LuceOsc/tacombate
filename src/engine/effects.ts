import type { AntojitoCard, EfectoAccion, GameState, Objetivo } from "./types";
import { oponenteIdx, revisarGanador } from "./selectors";
import { pickRandom } from "./rng";

export interface ObjetivoSeleccionado {
  jugadorIdx: 0 | 1;
  slotIndex: number;
}

function resolverIdx(actorIdx: 0 | 1, objetivo: Objetivo): 0 | 1 {
  return objetivo === "propio" ? actorIdx : oponenteIdx(actorIdx);
}

export function destruirAntojito(
  state: GameState,
  jugadorIdx: 0 | 1,
  slotIndex: number,
  log: string[]
) {
  const jugador = state.jugadores[jugadorIdx];
  const slot = jugador.campo.antojitos[slotIndex];
  if (!slot) return;
  jugador.botePasura.push(slot.card);
  jugador.campo.antojitos[slotIndex] = null;
  log.push(`${slot.card.def.nombre} de ${jugador.nombre} fue destruido.`);
  dispararAlDestruirRival(state, oponenteIdx(jugadorIdx), log);
}

// Efecto pasivo de los antojitos que "reaccionan" cada vez que un antojito
// del rival es destruido, ya sea en batalla o por un efecto (sinergia del
// mazo Control). beneficiarioIdx es el dueño del antojito que murió.
function dispararAlDestruirRival(state: GameState, beneficiarioIdx: 0 | 1, log: string[]) {
  state.jugadores[beneficiarioIdx].campo.antojitos.forEach((slot, i) => {
    if (!slot || slot.bocaAbajo) return;
    const antojito = slot.card.def as AntojitoCard;
    if (!antojito.alDestruirRival) return;
    log.push(`${antojito.nombre} reacciona: ${antojito.alDestruirRival.descripcion}`);
    aplicarEfecto(
      state,
      beneficiarioIdx,
      antojito.alDestruirRival.accion,
      { jugadorIdx: beneficiarioIdx, slotIndex: i },
      log
    );
  });
}

export function robarCartas(
  state: GameState,
  jugadorIdx: 0 | 1,
  cantidad: number,
  log: string[]
) {
  const jugador = state.jugadores[jugadorIdx];
  for (let i = 0; i < cantidad; i++) {
    if (jugador.libreria.length === 0) {
      log.push(
        `${jugador.nombre} no tiene cartas para robar y pierde el duelo.`
      );
      state.ganador = jugadorIdx === 0 ? "B" : "A";
      return;
    }
    const carta = jugador.libreria.shift()!;
    jugador.mano.push(carta);
  }
}

function descartarAlAzar(
  state: GameState,
  jugadorIdx: 0 | 1,
  cantidad: number,
  log: string[]
) {
  const jugador = state.jugadores[jugadorIdx];
  for (let i = 0; i < cantidad; i++) {
    const carta = pickRandom(jugador.mano);
    if (!carta) break;
    jugador.mano = jugador.mano.filter((c) => c.instanceId !== carta.instanceId);
    jugador.botePasura.push(carta);
    log.push(`${jugador.nombre} descartó ${carta.def.nombre}.`);
  }
}

// Aplica una acción de efecto sobre el estado (ya clonado por el llamador).
// Devuelve el mismo state mutado para encadenar.
export function aplicarEfecto(
  state: GameState,
  actorIdx: 0 | 1,
  accion: EfectoAccion,
  objetivo: ObjetivoSeleccionado | null,
  log: string[]
): GameState {
  switch (accion.tipo) {
    case "dano": {
      const idx = resolverIdx(actorIdx, accion.objetivo);
      state.jugadores[idx].puntosSabor -= accion.cantidad;
      log.push(
        `${state.jugadores[idx].nombre} recibe ${accion.cantidad} de daño directo.`
      );
      return revisarGanador(state);
    }
    case "curar": {
      const idx = resolverIdx(actorIdx, accion.objetivo);
      state.jugadores[idx].puntosSabor += accion.cantidad;
      log.push(
        `${state.jugadores[idx].nombre} recupera ${accion.cantidad} puntos de sabor.`
      );
      return state;
    }
    case "robar": {
      const idx = resolverIdx(actorIdx, accion.objetivo);
      robarCartas(state, idx, accion.cantidad, log);
      return revisarGanador(state);
    }
    case "descartar": {
      const idx = resolverIdx(actorIdx, accion.objetivo);
      descartarAlAzar(state, idx, accion.cantidad, log);
      return state;
    }
    case "destruir_objetivo": {
      if (!objetivo) return state;
      destruirAntojito(state, objetivo.jugadorIdx, objetivo.slotIndex, log);
      return state;
    }
    case "destruir_todos": {
      const idxs: (0 | 1)[] =
        accion.alcance === "ambos" ? [0, 1] : [oponenteIdx(actorIdx)];
      for (const idx of idxs) {
        state.jugadores[idx].campo.antojitos.forEach((_, slotIndex) => {
          if (state.jugadores[idx].campo.antojitos[slotIndex]) {
            destruirAntojito(state, idx, slotIndex, log);
          }
        });
      }
      return state;
    }
    case "boost": {
      const targets: { jugadorIdx: 0 | 1; slotIndex: number }[] = [];
      if (accion.alcance === "todos_propios") {
        state.jugadores[actorIdx].campo.antojitos.forEach((s, i) => {
          if (s) targets.push({ jugadorIdx: actorIdx, slotIndex: i });
        });
      } else if (objetivo) {
        targets.push(objetivo);
      }
      for (const t of targets) {
        const slot = state.jugadores[t.jugadorIdx].campo.antojitos[t.slotIndex];
        if (!slot) continue;
        if (accion.stat === "atk" || accion.stat === "ambos") {
          slot.boostTemporal.atk += accion.cantidad;
        }
        if (accion.stat === "def" || accion.stat === "ambos") {
          slot.boostTemporal.def += accion.cantidad;
        }
        log.push(
          `${slot.card.def.nombre} gana +${accion.cantidad} ${accion.stat.toUpperCase()}.`
        );
      }
      return state;
    }
    case "negar_ataque": {
      // Manejado explícitamente por el flujo de batalla (ver actions.ts).
      return state;
    }
    case "invocar_especial": {
      // Manejado explícitamente por el flujo de invocación (ver actions.ts).
      return state;
    }
    default:
      return state;
  }
}
