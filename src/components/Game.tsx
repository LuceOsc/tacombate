import { useEffect, useRef, useState } from "react";
import type { CardInstance, DeckList, GameState, Posicion } from "../engine/types";
import { createInitialState } from "../engine/state";
import {
  invocarNormal,
  invocarTributo,
  voltearAntojito,
  cambiarPosicion,
  jugarSalsaDesdeMano,
  ponerCartaBocaAbajo,
  jugarSazon,
  activarCartaSet,
  declararAtaque,
  resolverBatallaPendiente,
  descartarCarta,
  avanzarFase,
  resolverInvocacionEspecial,
} from "../engine/actions";
import type { ObjetivoSeleccionado } from "../engine/effects";
import {
  oponenteIdx,
  puedeInvocacionNormal,
  puedeInvocacionTributo,
  puedeJugarHechizo,
  MAX_HECHIZOS_POR_TURNO,
  tributosRequeridos,
} from "../engine/selectors";
import { iaConsiderarRespuesta, iaJugarTurnoCompleto } from "../ai/basicAI";
import PlayerField from "./PlayerField";
import Hand from "./Hand";
import CardView from "./CardView";
import { usarSonidoDeJuego } from "../audio/usarSonidoDeJuego";
import { alternarSonido, desbloquearAudio, sonidoHabilitado, sonidoClick } from "../audio/sfx";
import { usarEfectosVisuales } from "../fx/usarEfectosVisuales";
import { crearEstadoTutorial } from "../tutorial/estadoTutorial";
import { usarGuiaTutorial } from "../tutorial/usarGuiaTutorial";
import GuiaTutorial from "./GuiaTutorial";
import { borrarPartida, guardarPartida } from "../persistencia/partidaGuardada";

type Interaccion =
  | { modo: "ninguna" }
  | { modo: "menu_antojito"; carta: CardInstance }
  | {
      modo: "seleccionar_tributos";
      carta: CardInstance;
      posicion: Posicion;
      bocaAbajo: boolean;
      requeridos: number;
      elegidos: number[];
    }
  | { modo: "menu_salsa"; carta: CardInstance }
  | { modo: "objetivo_salsa"; carta: CardInstance }
  | { modo: "objetivo_set"; jugadorIdx: 0 | 1; zona: "salsa" | "travesura"; slotIndex: number }
  | { modo: "seleccionar_ataque"; atacanteSlot: number };

const NOMBRES_FASE: Record<GameState["fase"], string> = {
  robo: "Robo",
  mantenimiento: "Mantenimiento",
  principal1: "Fase Principal 1",
  batalla: "Fase de Batalla",
  principal2: "Fase Principal 2",
  final: "Fase Final",
};

function primerLibre(slots: (unknown | null)[]): number {
  return slots.findIndex((s) => s === null);
}

interface Props {
  nombreA: string;
  nombreB: string;
  vsIA: boolean;
  mazoA?: DeckList;
  mazoB?: DeckList;
  tutorial?: boolean;
  estadoInicial?: GameState;
  onSalir: () => void;
}

export default function Game({
  nombreA,
  nombreB,
  vsIA,
  mazoA,
  mazoB,
  tutorial = false,
  estadoInicial,
  onSalir,
}: Props) {
  const [gameState, setGameState] = useState<GameState>(
    () => estadoInicial ?? (tutorial ? crearEstadoTutorial() : createInitialState(nombreA, nombreB, vsIA, mazoA!, mazoB!))
  );
  const [interaccion, setInteraccion] = useState<Interaccion>({ modo: "ninguna" });
  const modoHotseat = !gameState.jugadores[0].esIA && !gameState.jugadores[1].esIA;
  const [handoffPending, setHandoffPending] = useState(modoHotseat);
  const [boteAbierto, setBoteAbierto] = useState<0 | 1 | null>(null);
  const [cartaAmpliada, setCartaAmpliada] = useState<{
    carta: CardInstance;
    faceDown: boolean;
    atkOverride?: number;
    defOverride?: number;
  } | null>(null);
  const prevTurnoRef = useRef(gameState.turnoDe);
  const aiLock = useRef(false);
  const [sonidoOn, setSonidoOn] = useState(sonidoHabilitado());
  const [historialAbierto, setHistorialAbierto] = useState(false);

  usarSonidoDeJuego(gameState, vsIA ? 0 : null);
  const { flashVida, sacudir } = usarEfectosVisuales(gameState);
  const guia = usarGuiaTutorial(gameState);

  useEffect(() => {
    if (gameState.ganador) {
      borrarPartida();
      return;
    }
    guardarPartida({ nombreA, nombreB, vsIA, mazoA, mazoB, tutorial, gameState });
  }, [gameState, nombreA, nombreB, vsIA, mazoA, mazoB, tutorial]);

  function handleSalir() {
    borrarPartida();
    onSalir();
  }

  useEffect(() => {
    desbloquearAudio();
    const habilitarAlPrimerClic = () => desbloquearAudio();
    document.addEventListener("pointerdown", habilitarAlPrimerClic, { once: true });
    return () => document.removeEventListener("pointerdown", habilitarAlPrimerClic);
  }, []);

  useEffect(() => {
    if (gameState.turnoDe !== prevTurnoRef.current) {
      prevTurnoRef.current = gameState.turnoDe;
      setInteraccion({ modo: "ninguna" });
      if (modoHotseat) setHandoffPending(true);
    }
  }, [gameState.turnoDe, modoHotseat]);

  useEffect(() => {
    if (gameState.ganador) return;
    const activo = gameState.jugadores[gameState.turnoDe];
    if (!activo.esIA) return;
    if (gameState.fase !== "principal1") return;
    if (aiLock.current) return;
    aiLock.current = true;
    const t = setTimeout(() => {
      setGameState((prev) => iaJugarTurnoCompleto(prev));
      aiLock.current = false;
    }, 800);
    return () => {
      clearTimeout(t);
      aiLock.current = false;
    };
  }, [gameState]);

  const jugadorActivoIdx = gameState.turnoDe;
  const jugadorActivo = gameState.jugadores[jugadorActivoIdx];
  const esHumanoActivo = !jugadorActivo.esIA;
  const bloqueado =
    !esHumanoActivo ||
    handoffPending ||
    !!gameState.ganador ||
    !!gameState.batallaPendiente ||
    !!gameState.invocacionEspecialPendiente;

  function actualizar(ns: GameState) {
    setGameState(ns);
  }

  function handleDeclararAtaque(atacanteSlot: number, objetivoSlot: number | null) {
    let ns = declararAtaque(gameState, atacanteSlot, objetivoSlot);
    const defensorIdx = oponenteIdx(ns.turnoDe);
    if (ns.jugadores[defensorIdx].esIA) {
      ns = iaConsiderarRespuesta(ns);
      ns = resolverBatallaPendiente(ns);
    }
    setGameState(ns);
    setInteraccion({ modo: "ninguna" });
  }

  function handleElegirInvocacionEspecial(carta: CardInstance) {
    const pendiente = gameState.invocacionEspecialPendiente;
    if (!pendiente) return;
    if (carta.def.kind !== "antojito" || carta.def.nivel > pendiente.nivelMaximo) return;
    actualizar(resolverInvocacionEspecial(gameState, carta.instanceId));
  }

  function handleDeclinarInvocacionEspecial() {
    actualizar(resolverInvocacionEspecial(gameState, null));
  }

  function handleClickHand(carta: CardInstance) {
    if (gameState.invocacionEspecialPendiente?.jugadorIdx === jugadorActivoIdx) {
      handleElegirInvocacionEspecial(carta);
      return;
    }
    if (bloqueado) return;
    if (gameState.fase !== "principal1" && gameState.fase !== "principal2") return;
    if (carta.def.kind === "antojito") {
      sonidoClick();
      setInteraccion({ modo: "menu_antojito", carta });
    } else if (carta.def.kind === "salsa") {
      sonidoClick();
      setInteraccion({ modo: "menu_salsa", carta });
    } else if (carta.def.kind === "travesura") {
      const slotIdx = primerLibre(jugadorActivo.campo.travesuras);
      if (slotIdx === -1) return;
      actualizar(ponerCartaBocaAbajo(gameState, carta.instanceId, "travesura", slotIdx));
    } else if (carta.def.kind === "sazon") {
      actualizar(jugarSazon(gameState, carta.instanceId));
    }
  }

  function handleInvocarNormal(posicion: Posicion, bocaAbajo: boolean) {
    if (interaccion.modo !== "menu_antojito") return;
    const slotIdx = primerLibre(jugadorActivo.campo.antojitos);
    if (slotIdx === -1) return;
    actualizar(invocarNormal(gameState, interaccion.carta.instanceId, slotIdx, posicion, bocaAbajo));
    setInteraccion({ modo: "ninguna" });
  }

  function handleIniciarTributo(posicion: Posicion, bocaAbajo: boolean) {
    if (interaccion.modo !== "menu_antojito") return;
    const carta = interaccion.carta;
    if (carta.def.kind !== "antojito") return;
    const requeridos = tributosRequeridos(carta.def.nivel);
    setInteraccion({
      modo: "seleccionar_tributos",
      carta,
      posicion,
      bocaAbajo,
      requeridos,
      elegidos: [],
    });
  }

  function handleSalsaJugarAhora() {
    if (interaccion.modo !== "menu_salsa") return;
    const carta = interaccion.carta;
    if (carta.def.kind !== "salsa") return;
    if (carta.def.efecto.requiereObjetivo) {
      setInteraccion({ modo: "objetivo_salsa", carta });
    } else {
      actualizar(jugarSalsaDesdeMano(gameState, carta.instanceId, null));
      setInteraccion({ modo: "ninguna" });
    }
  }

  function handleSalsaSet() {
    if (interaccion.modo !== "menu_salsa") return;
    const slotIdx = primerLibre(jugadorActivo.campo.salsas);
    if (slotIdx === -1) return;
    actualizar(ponerCartaBocaAbajo(gameState, interaccion.carta.instanceId, "salsa", slotIdx));
    setInteraccion({ modo: "ninguna" });
  }

  function handleClickAntojitoSlot(jugadorIdx: 0 | 1, slotIndex: number) {
    if (gameState.ganador || handoffPending) return;
    const state = gameState;

    if (interaccion.modo === "objetivo_salsa") {
      if (jugadorIdx === state.turnoDe) return;
      const slot = state.jugadores[jugadorIdx].campo.antojitos[slotIndex];
      if (!slot) return;
      const objetivo: ObjetivoSeleccionado = { jugadorIdx, slotIndex };
      actualizar(jugarSalsaDesdeMano(state, interaccion.carta.instanceId, objetivo));
      setInteraccion({ modo: "ninguna" });
      return;
    }

    if (interaccion.modo === "objetivo_set") {
      if (jugadorIdx === interaccion.jugadorIdx) return;
      const slot = state.jugadores[jugadorIdx].campo.antojitos[slotIndex];
      if (!slot) return;
      const objetivo: ObjetivoSeleccionado = { jugadorIdx, slotIndex };
      actualizar(
        activarCartaSet(state, interaccion.jugadorIdx, interaccion.zona, interaccion.slotIndex, objetivo)
      );
      setInteraccion({ modo: "ninguna" });
      return;
    }

    if (interaccion.modo === "seleccionar_tributos") {
      if (jugadorIdx !== state.turnoDe) return;
      const slot = state.jugadores[jugadorIdx].campo.antojitos[slotIndex];
      if (!slot) return;
      const yaElegido = interaccion.elegidos.includes(slotIndex);
      const elegidos = yaElegido
        ? interaccion.elegidos.filter((x) => x !== slotIndex)
        : [...interaccion.elegidos, slotIndex];
      if (elegidos.length >= interaccion.requeridos) {
        const finales = elegidos.slice(0, interaccion.requeridos);
        actualizar(
          invocarTributo(
            state,
            interaccion.carta.instanceId,
            finales[0],
            interaccion.posicion,
            interaccion.bocaAbajo,
            finales
          )
        );
        setInteraccion({ modo: "ninguna" });
      } else {
        setInteraccion({ ...interaccion, elegidos });
      }
      return;
    }

    if (interaccion.modo === "seleccionar_ataque") {
      if (jugadorIdx === state.turnoDe) {
        const slot = state.jugadores[jugadorIdx].campo.antojitos[slotIndex];
        if (slot && !slot.bocaAbajo && slot.posicion === "ataque" && !slot.yaAtaco) {
          setInteraccion({ modo: "seleccionar_ataque", atacanteSlot: slotIndex });
        }
        return;
      }
      const slot = state.jugadores[jugadorIdx].campo.antojitos[slotIndex];
      if (!slot) return;
      handleDeclararAtaque(interaccion.atacanteSlot, slotIndex);
      return;
    }

    // Modo "ninguna": iniciar una acción sobre el propio campo.
    if (bloqueado) return;
    if (jugadorIdx !== state.turnoDe) return;
    const slot = jugadorActivo.campo.antojitos[slotIndex];
    if (!slot) return;

    if (state.fase === "principal1" || state.fase === "principal2") {
      if (slot.bocaAbajo) {
        actualizar(voltearAntojito(state, slotIndex));
      } else if (!slot.entroEsteTurno && !slot.yaCambioPosicion && !slot.yaAtaco) {
        actualizar(cambiarPosicion(state, slotIndex));
      }
      return;
    }
    if (state.fase === "batalla" && !state.batallaPendiente) {
      if (!slot.bocaAbajo && slot.posicion === "ataque" && !slot.yaAtaco) {
        setInteraccion({ modo: "seleccionar_ataque", atacanteSlot: slotIndex });
      }
    }
  }

  function handleClickSetSlot(jugadorIdx: 0 | 1, zona: "salsa" | "travesura", slotIndex: number) {
    if (gameState.ganador || handoffPending) return;
    const slotArr =
      zona === "salsa"
        ? gameState.jugadores[jugadorIdx].campo.salsas
        : gameState.jugadores[jugadorIdx].campo.travesuras;
    const slot = slotArr[slotIndex];
    if (!slot || !slot.bocaAbajo) return;
    if (interaccion.modo !== "ninguna") return;
    const efecto = slot.card.def.kind === "salsa" || slot.card.def.kind === "travesura" ? slot.card.def.efecto : null;
    if (!efecto) return;
    if (efecto.requiereObjetivo) {
      setInteraccion({ modo: "objetivo_set", jugadorIdx, zona, slotIndex });
    } else {
      actualizar(activarCartaSet(gameState, jugadorIdx, zona, slotIndex, null));
    }
  }

  function handleAvanzarFase() {
    if (bloqueado) return;
    if (gameState.fase === "final" && jugadorActivo.mano.length > 6) return;
    sonidoClick();
    setInteraccion({ modo: "ninguna" });
    actualizar(avanzarFase(gameState));
  }

  function handleContinuarBatalla() {
    actualizar(resolverBatallaPendiente(gameState));
  }

  function handleDescartar(carta: CardInstance) {
    actualizar(descartarCarta(gameState, jugadorActivoIdx, carta.instanceId));
  }

  function handleAmpliar(carta: CardInstance, faceDown: boolean, atkOverride?: number, defOverride?: number) {
    setCartaAmpliada({ carta, faceDown, atkOverride, defOverride });
  }

  const antojitosResaltadosPropios: number[] = [];
  const antojitosResaltadosRival: number[] = [];
  if (interaccion.modo === "seleccionar_tributos") {
    antojitosResaltadosPropios.push(...interaccion.elegidos);
  }
  if (interaccion.modo === "seleccionar_ataque") {
    antojitosResaltadosPropios.push(interaccion.atacanteSlot);
  }

  const rivalIdx = oponenteIdx(jugadorActivoIdx);
  const rivalTieneAntojitos = gameState.jugadores[rivalIdx].campo.antojitos.some((s) => s !== null);

  if (gameState.ganador) {
    const texto =
      gameState.ganador === "empate"
        ? "¡El duelo termina en empate!"
        : `¡${gameState.jugadores[gameState.ganador === "A" ? 0 : 1].nombre} gana el duelo!`;
    return (
      <div className="pantalla-final">
        <h1>{texto}</h1>
        {tutorial && (
          <p>🎉 ¡Terminaste el duelo de práctica! Ya conoces lo básico — anímate a jugar una partida real.</p>
        )}
        <button onClick={handleSalir}>Volver al menú</button>
      </div>
    );
  }

  if (handoffPending) {
    return (
      <div className="pantalla-handoff">
        <h1>Turno de {jugadorActivo.nombre}</h1>
        <p>Pasa el dispositivo y continúa cuando estés listo.</p>
        <button onClick={() => setHandoffPending(false)}>Continuar</button>
      </div>
    );
  }

  return (
    <div className={`game-shell ${sacudir ? "sacudida" : ""}`}>
      <div className="top-bar">
        <span key={`${gameState.turno.numeroTurno}-${gameState.fase}`} className="turno-info">
          Turno {gameState.turno.numeroTurno} — {jugadorActivo.nombre} — {NOMBRES_FASE[gameState.fase]}
        </span>
        <div className="top-bar-botones">
          <button
            onClick={() => setHistorialAbierto(true)}
            className="btn-historial"
            title="Ver historial de la partida"
          >
            📜
          </button>
          <button
            onClick={() => setSonidoOn(alternarSonido())}
            className="btn-sonido"
            title={sonidoOn ? "Silenciar" : "Activar sonido"}
          >
            {sonidoOn ? "🔊" : "🔇"}
          </button>
          <button onClick={handleSalir} className="btn-salir">
            Salir
          </button>
        </div>
      </div>

      {tutorial && <GuiaTutorial texto={guia.texto} paso={guia.paso} total={guia.total} />}

      <PlayerField
        state={gameState}
        jugador={gameState.jugadores[rivalIdx]}
        jugadorIdx={rivalIdx}
        esRival
        antojitosResaltados={antojitosResaltadosRival}
        onClickAntojito={(i) => handleClickAntojitoSlot(rivalIdx, i)}
        onClickSalsa={(i) => handleClickSetSlot(rivalIdx, "salsa", i)}
        onClickTravesura={(i) => handleClickSetSlot(rivalIdx, "travesura", i)}
        onVerBote={() => setBoteAbierto(rivalIdx)}
        onAmpliar={handleAmpliar}
        flashVida={flashVida[rivalIdx]}
      />

      <PlayerField
        state={gameState}
        jugador={jugadorActivo}
        jugadorIdx={jugadorActivoIdx}
        esRival={false}
        antojitosResaltados={antojitosResaltadosPropios}
        antojitoSeleccionado={interaccion.modo === "seleccionar_ataque" ? interaccion.atacanteSlot : null}
        onClickAntojito={(i) => handleClickAntojitoSlot(jugadorActivoIdx, i)}
        onClickSalsa={(i) => handleClickSetSlot(jugadorActivoIdx, "salsa", i)}
        onClickTravesura={(i) => handleClickSetSlot(jugadorActivoIdx, "travesura", i)}
        onVerBote={() => setBoteAbierto(jugadorActivoIdx)}
        onAmpliar={handleAmpliar}
        flashVida={flashVida[jugadorActivoIdx]}
      />

      <div className="action-bar">
        {interaccion.modo === "menu_antojito" && interaccion.carta.def.kind === "antojito" && (
          <div className="menu-flotante">
            <span>{interaccion.carta.def.nombre}</span>
            {tributosRequeridos(interaccion.carta.def.nivel) === 0 ? (
              <>
                <button disabled={!puedeInvocacionNormal(gameState)} onClick={() => handleInvocarNormal("ataque", false)}>
                  ⚔ Invocar en Ataque
                </button>
                <button disabled={!puedeInvocacionNormal(gameState)} onClick={() => handleInvocarNormal("defensa", false)}>
                  🛡 Invocar en Defensa
                </button>
                <button disabled={!puedeInvocacionNormal(gameState)} onClick={() => handleInvocarNormal("defensa", true)}>
                  ❓ Boca abajo (Defensa)
                </button>
              </>
            ) : (
              <>
                <button disabled={!puedeInvocacionTributo(gameState)} onClick={() => handleIniciarTributo("ataque", false)}>
                  ⚔ Tributo (Ataque) — requiere {tributosRequeridos(interaccion.carta.def.nivel)}
                </button>
                <button disabled={!puedeInvocacionTributo(gameState)} onClick={() => handleIniciarTributo("defensa", false)}>
                  🛡 Tributo (Defensa)
                </button>
              </>
            )}
            <button onClick={() => setInteraccion({ modo: "ninguna" })}>Cancelar</button>
          </div>
        )}

        {interaccion.modo === "seleccionar_tributos" && (
          <div className="menu-flotante">
            <span>
              Selecciona {interaccion.requeridos} sacrificio(s): {interaccion.elegidos.length}/{interaccion.requeridos}
            </span>
            <button onClick={() => setInteraccion({ modo: "ninguna" })}>Cancelar</button>
          </div>
        )}

        {interaccion.modo === "menu_salsa" && (
          <div className="menu-flotante">
            <span>
              {interaccion.carta.def.nombre} (hechizos jugados: {gameState.turno.hechizosJugados}/{MAX_HECHIZOS_POR_TURNO})
            </span>
            <button disabled={!puedeJugarHechizo(gameState)} onClick={handleSalsaJugarAhora}>
              ▶ Jugar ahora
            </button>
            <button disabled={!puedeJugarHechizo(gameState)} onClick={handleSalsaSet}>
              ❓ Colocar boca abajo
            </button>
            <button onClick={() => setInteraccion({ modo: "ninguna" })}>Cancelar</button>
          </div>
        )}

        {interaccion.modo === "objetivo_salsa" && (
          <div className="menu-flotante">
            <span>Selecciona un antojito rival como objetivo.</span>
            <button onClick={() => setInteraccion({ modo: "ninguna" })}>Cancelar</button>
          </div>
        )}

        {interaccion.modo === "objetivo_set" && (
          <div className="menu-flotante">
            <span>Selecciona un antojito rival como objetivo.</span>
            <button onClick={() => setInteraccion({ modo: "ninguna" })}>Cancelar</button>
          </div>
        )}

        {interaccion.modo === "seleccionar_ataque" && (
          <div className="menu-flotante">
            <span>Selecciona el objetivo del ataque.</span>
            {!rivalTieneAntojitos && (
              <button onClick={() => handleDeclararAtaque(interaccion.atacanteSlot, null)}>
                💥 Ataque Directo
              </button>
            )}
            <button onClick={() => setInteraccion({ modo: "ninguna" })}>Cancelar</button>
          </div>
        )}

        {gameState.invocacionEspecialPendiente && gameState.invocacionEspecialPendiente.jugadorIdx === jugadorActivoIdx && (
          <div className="menu-flotante">
            <span>
              Invocación especial gratuita: elige una mascota de nivel ≤{gameState.invocacionEspecialPendiente.nivelMaximo} de tu mano.
            </span>
            <button onClick={handleDeclinarInvocacionEspecial}>Declinar</button>
          </div>
        )}

        {gameState.batallaPendiente && !gameState.batallaPendiente.cancelada && (
          <div className="menu-flotante">
            <span>
              {gameState.jugadores[oponenteIdx(gameState.turnoDe)].nombre} puede responder con una travesura.
            </span>
            <button onClick={handleContinuarBatalla}>Continuar</button>
          </div>
        )}

        {gameState.fase === "final" && jugadorActivo.mano.length > 6 && (
          <div className="menu-flotante">
            <span>Debes descartar hasta tener 6 cartas ({jugadorActivo.mano.length}/6).</span>
          </div>
        )}

        {interaccion.modo === "ninguna" && !gameState.batallaPendiente && !gameState.invocacionEspecialPendiente && (
          <button className="btn-siguiente-fase" disabled={bloqueado} onClick={handleAvanzarFase}>
            {gameState.fase === "final" && jugadorActivo.mano.length <= 6 ? "Terminar Turno" : "Siguiente Fase ▶"}
          </button>
        )}
      </div>

      <Hand
        cartas={jugadorActivo.mano}
        seleccionadaId={
          interaccion.modo === "menu_antojito" ||
          interaccion.modo === "menu_salsa" ||
          interaccion.modo === "seleccionar_tributos" ||
          interaccion.modo === "objetivo_salsa"
            ? interaccion.carta.instanceId
            : null
        }
        onClickCarta={
          gameState.fase === "final" && jugadorActivo.mano.length > 6 ? handleDescartar : handleClickHand
        }
        onAmpliar={(carta) => handleAmpliar(carta, false)}
      />

      {historialAbierto && (
        <div className="modal-overlay" onClick={() => setHistorialAbierto(false)}>
          <div className="modal-contenido" onClick={(e) => e.stopPropagation()}>
            <h3>Historial de la partida</h3>
            <div className="log-panel log-panel--modal">
              {gameState.log.map((linea, i) => (
                <div key={i}>{linea}</div>
              ))}
            </div>
            <button onClick={() => setHistorialAbierto(false)}>Cerrar</button>
          </div>
        </div>
      )}

      {boteAbierto !== null && (
        <div className="modal-overlay" onClick={() => setBoteAbierto(null)}>
          <div className="modal-contenido" onClick={(e) => e.stopPropagation()}>
            <h3>Bote de basura de {gameState.jugadores[boteAbierto].nombre}</h3>
            <div className="modal-cartas">
              {gameState.jugadores[boteAbierto].botePasura.map((c) => (
                <CardView
                  key={c.instanceId}
                  card={c}
                  small
                  onAmpliar={() => handleAmpliar(c, false)}
                />
              ))}
              {gameState.jugadores[boteAbierto].botePasura.length === 0 && <span>Vacío</span>}
            </div>
            <button onClick={() => setBoteAbierto(null)}>Cerrar</button>
          </div>
        </div>
      )}

      {cartaAmpliada && (
        <div className="modal-overlay" onClick={() => setCartaAmpliada(null)}>
          <div className="modal-contenido" onClick={(e) => e.stopPropagation()}>
            <CardView
              card={cartaAmpliada.carta}
              faceDown={cartaAmpliada.faceDown}
              grande
              atkOverride={cartaAmpliada.atkOverride}
              defOverride={cartaAmpliada.defOverride}
            />
            <button onClick={() => setCartaAmpliada(null)}>Cerrar</button>
          </div>
        </div>
      )}
    </div>
  );
}
