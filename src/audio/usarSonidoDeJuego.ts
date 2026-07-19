import { useEffect, useRef } from "react";
import type { GameState } from "../engine/types";
import * as sfx from "./sfx";

// Reglas para elegir un sonido a partir del texto de una línea del log.
// El orden importa: se evalúa de arriba hacia abajo y se detiene en el
// primer patrón que haga match.
const REGLAS: [RegExp, () => void][] = [
  [/fue destruido\./, sfx.sonidoDestruir],
  [/pierde \d+ puntos de sabor/, sfx.sonidoDano],
  [/recupera \d+ puntos de sabor/, sfx.sonidoCurar],
  [/^Efecto de invocación:|reacciona:/, sfx.sonidoChispa],
  [/cancela el ataque|fue cancelado/, sfx.sonidoCancelar],
  [/declara ataque/, sfx.sonidoAtaque],
  [/invoca especialmente|invoca a|sacrifica .* para invocar/, sfx.sonidoInvocar],
  [/\bactiva\b/, sfx.sonidoHechizo],
  [/coloca una carta boca abajo|cambia a posición/, sfx.sonidoColocar],
  [/descarta/, sfx.sonidoDescartar],
  [/^--- Turno de/, sfx.sonidoTurno],
];

function reproducirPorLinea(linea: string) {
  for (const [patron, reproducir] of REGLAS) {
    if (patron.test(linea)) {
      reproducir();
      return;
    }
  }
}

// Reproduce sonidos reaccionando a los cambios de estado del duelo: nuevas
// líneas de log (cubre tanto acciones del jugador como de la IA) y el fin
// del duelo (victoria/derrota/empate).
export function usarSonidoDeJuego(gameState: GameState, jugadorHumanoIdx: 0 | 1 | null) {
  const prevLogLen = useRef(gameState.log.length);
  const prevGanador = useRef(gameState.ganador);

  useEffect(() => {
    const nuevas = gameState.log.slice(prevLogLen.current);
    prevLogLen.current = gameState.log.length;
    for (const linea of nuevas) {
      reproducirPorLinea(linea);
    }

    if (gameState.ganador && !prevGanador.current) {
      if (gameState.ganador === "empate") {
        sfx.sonidoTurno();
      } else if (jugadorHumanoIdx === null) {
        sfx.sonidoVictoria();
      } else {
        const idxGanador = gameState.ganador === "A" ? 0 : 1;
        if (idxGanador === jugadorHumanoIdx) sfx.sonidoVictoria();
        else sfx.sonidoDerrota();
      }
    }
    prevGanador.current = gameState.ganador;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState]);
}
