interface Props {
  onVolver: () => void;
  onEmpezarTutorial: () => void;
}

export default function Reglas({ onVolver, onEmpezarTutorial }: Props) {
  return (
    <div className="reglas">
      <h2>Cómo jugar</h2>

      <div className="reglas-cuerpo">
        <section className="regla-seccion">
          <h3>🎯 Objetivo</h3>
          <p>
            Reduce los <strong>puntos de sabor</strong> del rival a 0. También ganas si tu rival
            no puede robar una carta cuando le toca.
          </p>
        </section>

        <section className="regla-seccion">
          <h3>🔄 Fases del turno</h3>
          <p>
            Cada turno pasa por: <strong>Robo</strong> (automático) → <strong>Mantenimiento</strong>{" "}
            (automático) → <strong>Fase Principal 1</strong> (invocar, jugar cartas) →{" "}
            <strong>Fase de Batalla</strong> (atacar) → <strong>Fase Principal 2</strong> (jugar más
            cartas) → <strong>Fase Final</strong> (descartar si tienes más de 6 cartas). El jugador
            que empieza el duelo no puede atacar en su primerísimo turno.
          </p>
        </section>

        <section className="regla-seccion">
          <h3>🃏 Tipos de carta</h3>
          <div className="reglas-chips">
            <span className="reglas-chip badge-dorado">🌮 Antojito</span>
            <span className="reglas-chip badge-salsa">🧴 Salsa</span>
            <span className="reglas-chip badge-travesura">🪤 Travesura</span>
            <span className="reglas-chip badge-sazon-fuerte">✨ Sazón</span>
          </div>
          <p>
            Los <strong>antojitos</strong> pelean por ti (tienen ATA/DEF). Las{" "}
            <strong>salsas</strong> son hechizos: se juegan boca arriba de inmediato o se colocan
            boca abajo para usarlas después. Las <strong>travesuras</strong> son trampas: siempre
            se colocan boca abajo y se activan cuando quieras, incluso en el turno rival. Los{" "}
            <strong>sazones</strong> son auras permanentes: los <em>fuertes</em> afectan a ambos
            jugadores (solo puede haber uno en juego), los <em>débiles</em> solo a su dueño.
          </p>
        </section>

        <section className="regla-seccion">
          <h3>⚔ Invocar antojitos</h3>
          <p>
            Hasta 2 invocaciones normales por turno (nivel 1-4, sin costo). Nivel 5-6 requiere
            sacrificar 1 antojito propio; nivel 7+ requiere sacrificar 2. Puedes invocarlos boca
            arriba (en ataque o defensa) o boca abajo (siempre en defensa) — boca abajo, el rival
            no sabe qué es hasta que lo ataca o tú lo volteas.
          </p>
        </section>

        <section className="regla-seccion">
          <h3>💥 Batalla</h3>
          <p>
            Si el rival no tiene antojitos, tu ataque va directo a sus puntos de sabor. Si el
            antojito rival está en <strong>ataque</strong>, se comparan los ATA de ambos: el mayor
            destruye al menor y la diferencia se descuenta de los puntos de sabor de quien perdió.
            Si está en <strong>defensa</strong>, se compara tu ATA contra su DEF: si ganas, lo
            destruyes sin daño a nadie; si pierdes, tú recibes la diferencia como daño (el
            antojito rival no se destruye).
          </p>
        </section>

        <section className="regla-seccion">
          <h3>🧴 Hechizos y trampas</h3>
          <p>
            Máximo <strong>3 hechizos por turno</strong> (cuenta tanto jugarlos directo como
            colocarlos boca abajo). Las trampas no tienen ese límite para activarse, solo para
            colocarlas (máximo 3 en el campo).
          </p>
        </section>
      </div>

      <div className="reglas-botones">
        <button onClick={onEmpezarTutorial}>🎓 Probar el tutorial</button>
        <button onClick={onVolver}>Volver al menú</button>
      </div>
    </div>
  );
}
