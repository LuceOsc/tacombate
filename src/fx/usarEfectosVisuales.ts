import { useEffect, useRef, useState } from "react";
import type { GameState } from "../engine/types";

export type Flash = "" | "dano" | "cura";

const PATRON_IMPACTO = /fue destruido\.|pierde \d+ puntos de sabor/;

// Deriva efectos visuales transitorios (flashes, sacudidas) a partir de los
// cambios de estado del duelo, con el mismo enfoque de "diff" que se usa
// para el sonido: así cubre tanto acciones del jugador como de la IA.
export function usarEfectosVisuales(gameState: GameState) {
  const prevPuntos = useRef<[number, number]>([
    gameState.jugadores[0].puntosSabor,
    gameState.jugadores[1].puntosSabor,
  ]);
  const prevLogLen = useRef(gameState.log.length);
  const [flashVida, setFlashVida] = useState<[Flash, Flash]>(["", ""]);
  const [sacudir, setSacudir] = useState(false);

  useEffect(() => {
    const timers: number[] = [];
    const actuales: [number, number] = [
      gameState.jugadores[0].puntosSabor,
      gameState.jugadores[1].puntosSabor,
    ];
    const nuevoFlash: [Flash, Flash] = ["", ""];
    for (const i of [0, 1] as const) {
      if (actuales[i] < prevPuntos.current[i]) nuevoFlash[i] = "dano";
      else if (actuales[i] > prevPuntos.current[i]) nuevoFlash[i] = "cura";
    }
    if (nuevoFlash[0] || nuevoFlash[1]) {
      setFlashVida(nuevoFlash);
      timers.push(window.setTimeout(() => setFlashVida(["", ""]), 500));
    }
    prevPuntos.current = actuales;

    const nuevasLineas = gameState.log.slice(prevLogLen.current);
    prevLogLen.current = gameState.log.length;
    if (nuevasLineas.some((linea) => PATRON_IMPACTO.test(linea))) {
      setSacudir(true);
      timers.push(window.setTimeout(() => setSacudir(false), 350));
    }

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [gameState]);

  return { flashVida, sacudir };
}
