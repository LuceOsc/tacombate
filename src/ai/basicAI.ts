import type { AntojitoCard, GameState } from "../engine/types";
import { oponenteIdx, statsEfectivos, tributosRequeridos } from "../engine/selectors";
import {
  invocarNormal,
  invocarTributo,
  jugarSalsaDesdeMano,
  ponerCartaBocaAbajo,
  jugarSazon,
  declararAtaque,
  resolverBatallaPendiente,
  activarCartaSet,
  descartarCarta,
  avanzarFase,
  resolverInvocacionEspecial,
} from "../engine/actions";
import type { ObjetivoSeleccionado } from "../engine/effects";

function indiceIA(state: GameState): 0 | 1 {
  return state.jugadores[0].esIA ? 0 : 1;
}

// ---- Respuesta reactiva: la IA decide si cancela un ataque en su contra ----
export function iaConsiderarRespuesta(state: GameState): GameState {
  if (!state.batallaPendiente || state.batallaPendiente.cancelada) return state;
  const aiIdx = indiceIA(state);
  const defensorIdx = oponenteIdx(state.turnoDe);
  if (defensorIdx !== aiIdx) return state;

  const jugador = state.jugadores[aiIdx];
  const idx = jugador.campo.travesuras.findIndex(
    (s) =>
      s &&
      s.bocaAbajo &&
      s.card.def.kind === "travesura" &&
      s.card.def.efecto.accion.tipo === "negar_ataque"
  );
  if (idx === -1) return state;
  return activarCartaSet(state, aiIdx, "travesura", idx, null);
}

// Resuelve automáticamente cualquier invocación especial gratuita pendiente
// de la IA (sinergia Mascotas), eligiendo siempre la mejor mascota elegible.
function iaResolverInvocacionEspecial(stateIn: GameState): GameState {
  let state = stateIn;
  const aiIdx = indiceIA(state);
  while (state.invocacionEspecialPendiente && state.invocacionEspecialPendiente.jugadorIdx === aiIdx) {
    const { nivelMaximo } = state.invocacionEspecialPendiente;
    const jugador = state.jugadores[aiIdx];
    const candidatos = jugador.mano
      .filter((c) => c.def.kind === "antojito" && (c.def as AntojitoCard).nivel <= nivelMaximo)
      .sort((a, b) => (b.def as AntojitoCard).atk - (a.def as AntojitoCard).atk);
    const elegido = candidatos[0] ?? null;
    state = resolverInvocacionEspecial(state, elegido ? elegido.instanceId : null);
  }
  return state;
}

// ---- Fase principal: invocar, jugar salsas/trampas/sazones ----
export function iaJugarFasePrincipal(stateIn: GameState): GameState {
  let state = stateIn;
  const aiIdx = indiceIA(state);
  if (state.turnoDe !== aiIdx) return state;
  const rivalIdx = oponenteIdx(aiIdx);

  // 1) Invocación normal de antojitos sin tributo, hasta 2 veces.
  for (let intento = 0; intento < 2; intento++) {
    const jugador = state.jugadores[aiIdx];
    const slotLibre = jugador.campo.antojitos.findIndex((s) => s === null);
    if (slotLibre === -1) break;
    const candidatos = jugador.mano
      .filter((c) => c.def.kind === "antojito" && tributosRequeridos((c.def as AntojitoCard).nivel) === 0)
      .sort((a, b) => (b.def as AntojitoCard).atk - (a.def as AntojitoCard).atk);
    if (candidatos.length === 0) break;
    const elegido = candidatos[0];
    const antojito = elegido.def as AntojitoCard;
    const posicion = antojito.atk >= 1000 ? "ataque" : "defensa";
    const bocaAbajo = posicion === "defensa";
    state = invocarNormal(state, elegido.instanceId, slotLibre, posicion, bocaAbajo);
    state = iaResolverInvocacionEspecial(state);
  }

  // 2) Invocación de tributo si tiene 2+ antojitos en campo y una carta fuerte en mano.
  {
    const jugador = state.jugadores[aiIdx];
    if (state.turno.invocacionesNormales === 0 && !state.turno.invocacionTributoUsada) {
      const enCampo = jugador.campo.antojitos
        .map((s, i) => ({ s, i }))
        .filter((x) => x.s !== null) as { s: NonNullable<typeof jugador.campo.antojitos[number]>; i: number }[];
      const candidatosTributo = jugador.mano
        .filter((c) => c.def.kind === "antojito" && tributosRequeridos((c.def as AntojitoCard).nivel) > 0)
        .sort((a, b) => (b.def as AntojitoCard).atk - (a.def as AntojitoCard).atk);
      const slotLibre = jugador.campo.antojitos.findIndex((s) => s === null);
      if (candidatosTributo.length > 0 && slotLibre !== -1) {
        const elegido = candidatosTributo[0];
        const req = tributosRequeridos((elegido.def as AntojitoCard).nivel);
        if (enCampo.length >= req) {
          const ordenados = [...enCampo].sort(
            (a, b) => (a.s.card.def as AntojitoCard).atk - (b.s.card.def as AntojitoCard).atk
          );
          const tributos = ordenados.slice(0, req).map((x) => x.i);
          state = invocarTributo(state, elegido.instanceId, slotLibre, "ataque", false, tributos);
          state = iaResolverInvocacionEspecial(state);
        }
      }
    }
  }

  // 3) Jugar una salsa ofensiva si conviene.
  {
    const jugador = state.jugadores[aiIdx];
    const salsaDano = jugador.mano.find(
      (c) => c.def.kind === "salsa" && c.def.efecto.accion.tipo === "dano"
    );
    if (salsaDano) {
      state = jugarSalsaDesdeMano(state, salsaDano.instanceId, null);
    } else {
      const salsaDestruir = jugador.mano.find(
        (c) => c.def.kind === "salsa" && c.def.efecto.accion.tipo === "destruir_objetivo"
      );
      if (salsaDestruir) {
        const rival = state.jugadores[rivalIdx];
        const idxObjetivo = rival.campo.antojitos.findIndex((s) => s !== null);
        if (idxObjetivo !== -1) {
          const objetivo: ObjetivoSeleccionado = { jugadorIdx: rivalIdx, slotIndex: idxObjetivo };
          state = jugarSalsaDesdeMano(state, salsaDestruir.instanceId, objetivo);
        }
      }
    }
  }

  // 4) Poner una travesura boca abajo si hay espacio.
  {
    const jugador = state.jugadores[aiIdx];
    const slotTrampa = jugador.campo.travesuras.findIndex((s) => s === null);
    const travesura = jugador.mano.find((c) => c.def.kind === "travesura");
    if (slotTrampa !== -1 && travesura) {
      state = ponerCartaBocaAbajo(state, travesura.instanceId, "travesura", slotTrampa);
    }
  }

  // 5) Sazón débil si no hay uno propio y no hay fuerte en juego.
  {
    const jugador = state.jugadores[aiIdx];
    const hayFuerte = state.jugadores.some((p) => p.campo.sazonFuerte !== null);
    if (!hayFuerte && !jugador.campo.sazonDebil) {
      const sazon = jugador.mano.find((c) => c.def.kind === "sazon" && c.def.fuerza === "debil");
      if (sazon) state = jugarSazon(state, sazon.instanceId);
    }
  }

  state = iaResolverInvocacionEspecial(state); // red de seguridad
  return state;
}

// ---- Fase de batalla: decide y resuelve ataques uno por uno ----
export function iaJugarFaseBatalla(stateIn: GameState): GameState {
  let state = stateIn;
  const aiIdx = indiceIA(state);
  if (state.turnoDe !== aiIdx) return state;
  const rivalIdx = oponenteIdx(aiIdx);

  const atacantes = state.jugadores[aiIdx].campo.antojitos
    .map((s, i) => ({ s, i }))
    .filter((x) => x.s && !x.s.bocaAbajo && x.s.posicion === "ataque" && !x.s.yaAtaco);

  for (const { i } of atacantes) {
    const rival = state.jugadores[rivalIdx];
    const objetivos = rival.campo.antojitos
      .map((s, idx) => ({ s, idx }))
      .filter((x) => x.s !== null);

    const atacante = state.jugadores[aiIdx].campo.antojitos[i];
    if (!atacante || atacante.yaAtaco) continue;
    const statsAtk = statsEfectivos(state, aiIdx, atacante);

    if (objetivos.length === 0) {
      state = declararAtaque(state, i, null);
      state = iaConsiderarRespuesta(state);
      state = resolverBatallaPendiente(state);
      continue;
    }

    // Elegir el mejor objetivo: prioriza destruir sin perder al atacante.
    let mejor: { idx: number; valor: number } | null = null;
    for (const o of objetivos) {
      const slot = o.s!;
      const stats = slot.bocaAbajo
        ? { atk: 1500, def: 1500 } // estimación para cartas desconocidas
        : statsEfectivos(state, rivalIdx, slot);
      const referencia = slot.posicion === "ataque" ? stats.atk : stats.def;
      if (statsAtk.atk > referencia) {
        const valor = statsAtk.atk - referencia;
        if (!mejor || valor > mejor.valor) mejor = { idx: o.idx, valor };
      }
    }
    if (mejor) {
      state = declararAtaque(state, i, mejor.idx);
      state = iaConsiderarRespuesta(state);
      state = resolverBatallaPendiente(state);
    }
    if (state.ganador) break;
  }

  return state;
}

// Ejecuta el turno completo de la IA de principio a fin, encadenando
// las fases automáticamente hasta devolver el control al jugador humano.
export function iaJugarTurnoCompleto(stateIn: GameState): GameState {
  let state = stateIn;
  const aiIdx = indiceIA(state);
  if (state.turnoDe !== aiIdx || state.fase !== "principal1") return state;

  state = iaJugarFasePrincipal(state);
  if (state.ganador) return state;
  state = avanzarFase(state);
  if (state.ganador) return state;

  if (state.fase === "batalla") {
    state = iaJugarFaseBatalla(state);
    if (state.ganador) return state;
    state = avanzarFase(state);
    if (state.ganador) return state;
  }

  if (state.fase === "principal2") {
    state = iaJugarFasePrincipal(state);
    if (state.ganador) return state;
  }

  state = avanzarFase(state); // -> final
  if (state.ganador) return state;
  state = iaDescartarSiNecesario(state);
  state = avanzarFase(state); // termina el turno, vuelve al humano
  return state;
}

export function iaDescartarSiNecesario(stateIn: GameState): GameState {
  let state = stateIn;
  const aiIdx = indiceIA(state);
  while (state.jugadores[aiIdx].mano.length > 6) {
    const jugadorActual = state.jugadores[aiIdx];
    const peor = [...jugadorActual.mano].sort((a, b) => {
      const atkA = a.def.kind === "antojito" ? a.def.atk : 0;
      const atkB = b.def.kind === "antojito" ? b.def.atk : 0;
      return atkA - atkB;
    })[0];
    state = descartarCarta(state, aiIdx, peor.instanceId);
  }
  return state;
}
