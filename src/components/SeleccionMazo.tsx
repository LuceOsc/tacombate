import type { DeckList } from "../engine/types";
import { DECKS, totalCartas } from "../data/decks";

interface Props {
  titulo: string;
  onElegir: (mazo: DeckList) => void;
}

export default function SeleccionMazo({ titulo, onElegir }: Props) {
  return (
    <div className="seleccion-mazo">
      <h2>{titulo}</h2>
      <div className="lista-mazos">
        {DECKS.map((mazo) => (
          <button key={mazo.id} className="tarjeta-mazo" onClick={() => onElegir(mazo)}>
            <span className="tarjeta-mazo-nombre">{mazo.nombre}</span>
            <span className="tarjeta-mazo-desc">{mazo.descripcion}</span>
            <span className="tarjeta-mazo-total">{totalCartas(mazo)} cartas</span>
          </button>
        ))}
      </div>
    </div>
  );
}
