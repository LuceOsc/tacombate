import { useState } from "react";
import type { CardInstance, Clase } from "../engine/types";

interface Props {
  card: CardInstance;
  faceDown?: boolean;
  small?: boolean;
  grande?: boolean;
  selected?: boolean;
  selectable?: boolean;
  disabled?: boolean;
  atkOverride?: number;
  defOverride?: number;
  onClick?: () => void;
  onAmpliar?: () => void;
}

const CLASE_BADGE: Record<Clase, string> = {
  Dorado: "badge-dorado",
  Asado: "badge-asado",
  Vapor: "badge-vapor",
  Callejero: "badge-callejero",
};

// El banner del nombre tiene ancho máximo fijo; para nombres largos bajamos
// el tamaño de fuente en vez de dejar que se corte feo.
function tamanoNombre(nombre: string): "xl" | "lg" | "md" | "sm" {
  if (nombre.length <= 14) return "xl";
  if (nombre.length <= 20) return "lg";
  if (nombre.length <= 26) return "md";
  return "sm";
}

// Intenta cargar el arte del personaje desde /cards/{id}.jpg (formato
// estándar del proyecto); si falla prueba .png, y si tampoco existe (no se
// ha generado la ilustración todavía) cae a un marcador de posición.
const EXTENSIONES_ARTE = ["jpg", "png", "svg"];

function ImageSlot({ id }: { id: string }) {
  const [intento, setIntento] = useState(0);
  if (intento >= EXTENSIONES_ARTE.length) {
    return (
      <div className="art-placeholder">
        <span className="art-placeholder-icono">🖼️</span>
        <span className="art-placeholder-texto">Arte del personaje</span>
      </div>
    );
  }
  return (
    <img
      className="art-imagen"
      src={`${import.meta.env.BASE_URL}cards/${id}.${EXTENSIONES_ARTE[intento]}`}
      alt=""
      onError={() => setIntento((i) => i + 1)}
    />
  );
}

function BotonLupa({ onAmpliar }: { onAmpliar: () => void }) {
  return (
    <button
      type="button"
      className="card-lupa"
      title="Ver carta en grande"
      onClick={(e) => {
        e.stopPropagation();
        onAmpliar();
      }}
    >
      🔍
    </button>
  );
}

export default function CardView({
  card,
  faceDown,
  small,
  grande,
  selected,
  selectable,
  disabled,
  atkOverride,
  defOverride,
  onClick,
  onAmpliar,
}: Props) {
  const marcoClases = [
    "card-frame",
    grande ? "card-frame--grande" : small ? "card-frame--small" : "card-frame--default",
    selected ? "card-frame--selected" : "",
    selectable ? "card-frame--selectable" : "",
    disabled ? "card-frame--disabled" : "",
  ]
    .filter(Boolean)
    .join(" ");

  if (faceDown) {
    return (
      <div className={marcoClases} onClick={onClick} title="Carta boca abajo">
        <div className="card-canvas card-canvas--back">
          <div className="back-swirl" />
          <div className="back-content">
            <div className="back-logo">🌶️</div>
            <div className="back-title">TACOMBATE</div>
            <div className="back-subtitle">ANTOJITOS DE COMBATE</div>
          </div>
        </div>
        {onAmpliar && <BotonLupa onAmpliar={onAmpliar} />}
      </div>
    );
  }

  const def = card.def;
  const esAntojito = def.kind === "antojito";

  let badgeTexto = "";
  let badgeClase = "";
  if (def.kind === "antojito") {
    badgeTexto = def.clase.toUpperCase();
    badgeClase = CLASE_BADGE[def.clase];
  } else if (def.kind === "salsa") {
    badgeTexto = "SALSA";
    badgeClase = "badge-salsa";
  } else if (def.kind === "travesura") {
    badgeTexto = "TRAVESURA";
    badgeClase = "badge-travesura";
  } else if (def.kind === "sazon") {
    badgeTexto = def.fuerza === "fuerte" ? "SAZÓN FUERTE" : "SAZÓN DÉBIL";
    badgeClase = def.fuerza === "fuerte" ? "badge-sazon-fuerte" : "badge-sazon-debil";
  }

  return (
    <div className={marcoClases} onClick={onClick}>
      <div className="card-canvas card-canvas--front">
        {esAntojito && (
          <div className="nivel-pill">
            <span>🌶️</span>
            <span className="nivel-numero">{def.nivel}</span>
          </div>
        )}

        <div className={`clase-badge ${badgeClase}`}>{badgeTexto}</div>

        <div className={`art-frame ${esAntojito ? "" : "art-frame--full"}`}>
          <ImageSlot id={def.id} />
          <div className="art-shine-wrap">
            <div className="art-shine" />
          </div>
        </div>

        {esAntojito && <div className={`tipo-tab ${badgeClase}`}>{def.tipo.toUpperCase()}</div>}

        <div className={`nombre-banner nombre-banner--${tamanoNombre(def.nombre)}`}>{def.nombre}</div>

        <div className={`desc-box ${esAntojito ? "" : "desc-box--full"}`}>
          <span>{def.descripcion}</span>
        </div>

        {esAntojito && (
          <div className="stats-bar">
            <div className="stat-atk">
              <span>👊</span>
              <span>{atkOverride ?? def.atk}</span>
            </div>
            <div className="stat-def">
              <span>🛡️</span>
              <span>{defOverride ?? def.def}</span>
            </div>
          </div>
        )}
      </div>
      {onAmpliar && <BotonLupa onAmpliar={onAmpliar} />}
    </div>
  );
}
