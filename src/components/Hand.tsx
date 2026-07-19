import type { CardInstance } from "../engine/types";
import CardView from "./CardView";

interface Props {
  cartas: CardInstance[];
  seleccionadaId?: string | null;
  onClickCarta?: (carta: CardInstance) => void;
  onAmpliar?: (carta: CardInstance) => void;
}

export default function Hand({ cartas, seleccionadaId, onClickCarta, onAmpliar }: Props) {
  return (
    <div className="hand-row">
      {cartas.map((carta) => (
        <CardView
          key={carta.instanceId}
          card={carta}
          selected={seleccionadaId === carta.instanceId}
          selectable
          onClick={() => onClickCarta?.(carta)}
          onAmpliar={() => onAmpliar?.(carta)}
        />
      ))}
      {cartas.length === 0 && <span className="hand-empty">Sin cartas en mano</span>}
    </div>
  );
}
