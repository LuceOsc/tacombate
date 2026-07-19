import { useState } from "react";
import Game from "./components/Game";
import SeleccionMazo from "./components/SeleccionMazo";
import Reglas from "./components/Reglas";
import type { DeckList } from "./engine/types";
import { cargarPartida } from "./persistencia/partidaGuardada";

type Modo = "menu" | "hotseat" | "ia";
type Paso = "modo" | "mazo1" | "mazo2" | "jugando" | "reglas" | "tutorial";

export default function App() {
  const [partidaGuardada] = useState(() => cargarPartida());
  const [modo, setModo] = useState<Modo>("menu");
  const [paso, setPaso] = useState<Paso>(
    partidaGuardada ? (partidaGuardada.tutorial ? "tutorial" : "jugando") : "modo"
  );
  const [mazoA, setMazoA] = useState<DeckList | null>(partidaGuardada?.mazoA ?? null);
  const [mazoB, setMazoB] = useState<DeckList | null>(partidaGuardada?.mazoB ?? null);

  function elegirModo(m: Modo) {
    setModo(m);
    setPaso("mazo1");
  }

  function volverAlMenu() {
    setModo("menu");
    setPaso("modo");
    setMazoA(null);
    setMazoB(null);
  }

  if (paso === "reglas") {
    return <Reglas onVolver={volverAlMenu} onEmpezarTutorial={() => setPaso("tutorial")} />;
  }

  if (paso === "tutorial") {
    return (
      <Game
        nombreA="Jugador"
        nombreB="IA Tutor"
        vsIA
        tutorial
        estadoInicial={partidaGuardada?.tutorial ? partidaGuardada.gameState : undefined}
        onSalir={volverAlMenu}
      />
    );
  }

  if (paso === "mazo1") {
    return (
      <SeleccionMazo
        titulo={modo === "hotseat" ? "Jugador 1: elige tu mazo" : "Elige tu mazo"}
        onElegir={(mazo) => {
          setMazoA(mazo);
          setPaso("mazo2");
        }}
      />
    );
  }

  if (paso === "mazo2") {
    return (
      <SeleccionMazo
        titulo={modo === "hotseat" ? "Jugador 2: elige tu mazo" : "Elige el mazo de la IA"}
        onElegir={(mazo) => {
          setMazoB(mazo);
          setPaso("jugando");
        }}
      />
    );
  }

  if (paso === "jugando" && mazoA && mazoB) {
    return (
      <Game
        nombreA={partidaGuardada?.nombreA ?? (modo === "hotseat" ? "Jugador 1" : "Jugador")}
        nombreB={partidaGuardada?.nombreB ?? (modo === "hotseat" ? "Jugador 2" : "IA Callejera")}
        vsIA={partidaGuardada?.vsIA ?? modo === "ia"}
        mazoA={mazoA}
        mazoB={mazoB}
        estadoInicial={!partidaGuardada?.tutorial ? partidaGuardada?.gameState : undefined}
        onSalir={volverAlMenu}
      />
    );
  }

  return (
    <div className="menu-inicio">
      <div className="menu-logo">🌶️</div>
      <h1>TACOMBATE</h1>
      <p className="subtitulo">Duelo de Antojitos</p>
      <div className="menu-botones">
        <button onClick={() => elegirModo("hotseat")}>👥 Jugar Local</button>
        <button onClick={() => elegirModo("ia")}>🤖 Jugar contra la IA</button>
      </div>
      <div className="menu-botones-secundarios">
        <button onClick={() => setPaso("tutorial")}>🎓 Tutorial</button>
        <button onClick={() => setPaso("reglas")}>❓ Cómo jugar</button>
      </div>
    </div>
  );
}
