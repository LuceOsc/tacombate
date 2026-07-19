import { useEffect, useRef, useState } from "react";
import type { GameState } from "../engine/types";

interface ContextoPaso {
  gameState: GameState;
  nuevasLineas: string[];
}

interface PasoTutorial {
  texto: string;
  avanza: (ctx: ContextoPaso) => boolean;
}

// Las condiciones de avance se anclan a "^Jugador " (el nombre fijo del
// jugador humano en el tutorial) para no confundir una acción de la IA con
// una del jugador.
const PASOS: PasoTutorial[] = [
  {
    texto: "Bienvenido a Tacombate. Este es un mini duelo de práctica con 4000 puntos de sabor 🥑. Espera a que la IA Tutor termine su primer turno...",
    avanza: ({ gameState }) => gameState.turnoDe === 0,
  },
  {
    texto: "Es tu turno. Haz clic en Taquito Novato (tu primera carta) y elige '⚔ Invocar en Ataque'.",
    avanza: ({ gameState }) => gameState.jugadores[0].campo.antojitos.some((s) => s !== null),
  },
  {
    texto: "¡Bien! Ahora haz clic en 'Siguiente Fase' hasta llegar a la Fase de Batalla.",
    avanza: ({ gameState }) => gameState.fase === "batalla" && gameState.turnoDe === 0,
  },
  {
    texto: "Haz clic en tu antojito, luego en un objetivo del rival (o 'Ataque Directo' si no tiene ninguno) para declarar el ataque.",
    avanza: ({ nuevasLineas }) => nuevasLineas.some((l) => /^Jugador declara ataque/.test(l)),
  },
  {
    texto: "Haz clic en 'Siguiente Fase' hasta llegar a Fase Principal 2. Luego prueba un hechizo: haz clic en Salsa de Chile Habanero y elige '▶ Jugar ahora' para dañar directo al rival.",
    avanza: ({ gameState }) => !gameState.jugadores[0].mano.some((c) => c.def.id === "sal-03"),
  },
  {
    texto: "Las trampas se colocan boca abajo y se pueden activar cuando quieras. Haz clic en Trampa del Comal Caliente para colocarla.",
    avanza: ({ gameState }) => !gameState.jugadores[0].mano.some((c) => c.def.id === "tra-01"),
  },
  {
    texto: "¡Ya sabes lo básico! Sigue jugando turnos, invoca, ataca y usa tus cartas hasta vencer a la IA Tutor.",
    avanza: () => false,
  },
];

// Deriva el paso actual del tutorial reaccionando a los cambios de estado
// del duelo (mismo enfoque de "diff" que el sonido y los efectos visuales),
// así que avanza sin importar si la acción fue exactamente la sugerida.
export function usarGuiaTutorial(gameState: GameState) {
  const [paso, setPaso] = useState(0);
  const prevLogLen = useRef(gameState.log.length);

  useEffect(() => {
    const nuevasLineas = gameState.log.slice(prevLogLen.current);
    prevLogLen.current = gameState.log.length;
    setPaso((actual) => {
      let p = actual;
      while (p < PASOS.length - 1 && PASOS[p].avanza({ gameState, nuevasLineas })) {
        p += 1;
      }
      return p;
    });
  }, [gameState]);

  return { paso, texto: PASOS[paso]?.texto ?? "", total: PASOS.length };
}
