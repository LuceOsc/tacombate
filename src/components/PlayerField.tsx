import type { CardInstance, GameState, PlayerState } from "../engine/types";
import { statsEfectivos } from "../engine/selectors";
import CardView from "./CardView";

interface Props {
  state: GameState;
  jugador: PlayerState;
  jugadorIdx: 0 | 1;
  esRival: boolean;
  antojitosResaltados?: number[];
  antojitoSeleccionado?: number | null;
  onClickAntojito?: (slotIndex: number) => void;
  onClickSalsa?: (slotIndex: number) => void;
  onClickTravesura?: (slotIndex: number) => void;
  onClickSazonFuerte?: () => void;
  onClickSazonDebil?: () => void;
  onVerBote?: () => void;
  onAmpliar?: (card: CardInstance, faceDown: boolean, atkOverride?: number, defOverride?: number) => void;
  flashVida?: "" | "dano" | "cura";
}

export default function PlayerField({
  state,
  jugador,
  jugadorIdx,
  esRival,
  antojitosResaltados = [],
  antojitoSeleccionado = null,
  onClickAntojito,
  onClickSalsa,
  onClickTravesura,
  onClickSazonFuerte,
  onClickSazonDebil,
  onVerBote,
  onAmpliar,
  flashVida = "",
}: Props) {
  return (
    <div className={`player-field ${esRival ? "player-field-rival" : "player-field-propio"}`}>
      <div className="field-top-row">
        <div className={`vida-box ${flashVida ? `vida-flash-${flashVida}` : ""}`}>
          <span className="vida-nombre">{jugador.nombre}</span>
          <span className="vida-puntos">{jugador.puntosSabor} 🥑</span>
        </div>
        <div className="zona-sazones">
          <div
            className={`sazon-slot ${jugador.campo.sazonFuerte ? "" : "slot-vacio"}`}
            onClick={onClickSazonFuerte}
            title="Sazón Fuerte (afecta a ambos jugadores)"
          >
            {jugador.campo.sazonFuerte ? (
              <CardView
                key={jugador.campo.sazonFuerte.card.instanceId}
                card={jugador.campo.sazonFuerte.card}
                small
                onAmpliar={() => onAmpliar?.(jugador.campo.sazonFuerte!.card, false)}
              />
            ) : (
              <span className="slot-label">Sazón fuerte</span>
            )}
          </div>
          <div
            className={`sazon-slot ${jugador.campo.sazonDebil ? "" : "slot-vacio"}`}
            onClick={onClickSazonDebil}
            title="Sazón Débil (solo tu campo)"
          >
            {jugador.campo.sazonDebil ? (
              <CardView
                key={jugador.campo.sazonDebil.card.instanceId}
                card={jugador.campo.sazonDebil.card}
                small
                onAmpliar={() => onAmpliar?.(jugador.campo.sazonDebil!.card, false)}
              />
            ) : (
              <span className="slot-label">Sazón débil</span>
            )}
          </div>
        </div>
        <div className="deck-info">
          <div className="deck-count" title="Librería">
            📚 {jugador.libreria.length}
          </div>
          <div className="bote-count" onClick={onVerBote} title="Ver bote de basura">
            🗑️ {jugador.botePasura.length}
          </div>
        </div>
      </div>

      <div className="zona-antojitos">
        {jugador.campo.antojitos.map((slot, i) => {
          const resaltado = antojitosResaltados.includes(i);
          const seleccionado = antojitoSeleccionado === i;
          return (
            <div
              key={i}
              className={`monster-slot ${slot ? "" : "slot-vacio"} ${
                slot?.posicion === "defensa" ? "slot-defensa" : ""
              } ${resaltado ? "slot-resaltado" : ""}`}
              onClick={() => onClickAntojito?.(i)}
            >
              {slot ? (
                <CardView
                  key={slot.card.instanceId}
                  card={slot.card}
                  small
                  faceDown={slot.bocaAbajo}
                  selected={seleccionado}
                  selectable={resaltado}
                  atkOverride={statsEfectivos(state, jugadorIdx, slot).atk}
                  defOverride={statsEfectivos(state, jugadorIdx, slot).def}
                  onAmpliar={() =>
                    onAmpliar?.(
                      slot.card,
                      esRival && slot.bocaAbajo,
                      statsEfectivos(state, jugadorIdx, slot).atk,
                      statsEfectivos(state, jugadorIdx, slot).def
                    )
                  }
                />
              ) : (
                <span className="slot-label">Antojito</span>
              )}
            </div>
          );
        })}
      </div>

      <div className="zona-hechizos-trampas">
        <div className="zona-salsas">
          {jugador.campo.salsas.map((slot, i) => (
            <div
              key={i}
              className={`spelltrap-slot ${slot ? "" : "slot-vacio"}`}
              onClick={() => onClickSalsa?.(i)}
            >
              {slot ? (
                <CardView
                  key={slot.card.instanceId}
                  card={slot.card}
                  small
                  faceDown={slot.bocaAbajo}
                  onAmpliar={() => onAmpliar?.(slot.card, esRival && slot.bocaAbajo)}
                />
              ) : (
                <span className="slot-label">Salsa</span>
              )}
            </div>
          ))}
        </div>
        <div className="zona-travesuras">
          {jugador.campo.travesuras.map((slot, i) => (
            <div
              key={i}
              className={`spelltrap-slot ${slot ? "" : "slot-vacio"}`}
              onClick={() => onClickTravesura?.(i)}
            >
              {slot ? (
                <CardView
                  key={slot.card.instanceId}
                  card={slot.card}
                  small
                  faceDown={slot.bocaAbajo}
                  onAmpliar={() => onAmpliar?.(slot.card, esRival && slot.bocaAbajo)}
                />
              ) : (
                <span className="slot-label">Travesura</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
