// ---- Tacombate: tipos de datos del motor de juego ----

export type Clase = "Dorado" | "Asado" | "Vapor" | "Callejero";

export type Tipo =
  | "Taco"
  | "Torta"
  | "Quesadilla"
  | "Tamal"
  | "Elote"
  | "Sope"
  | "Tostada"
  | "Mulita"
  | "Gordita"
  | "Especial";

export type Posicion = "ataque" | "defensa";

// ---- Efectos ----
// Vocabulario reducido de efectos que el motor sabe interpretar.
export type Objetivo = "propio" | "rival";

export type EfectoAccion =
  | { tipo: "dano"; objetivo: Objetivo; cantidad: number }
  | { tipo: "curar"; objetivo: Objetivo; cantidad: number }
  | { tipo: "robar"; objetivo: Objetivo; cantidad: number }
  | { tipo: "descartar"; objetivo: Objetivo; cantidad: number }
  | { tipo: "destruir_objetivo" }
  | { tipo: "destruir_todos"; alcance: "rival" | "ambos" }
  | {
      tipo: "boost";
      stat: "atk" | "def" | "ambos";
      cantidad: number;
      alcance: "propio" | "todos_propios" | "objetivo";
      duracion: "turno" | "permanente";
    }
  | { tipo: "negar_ataque" }
  | { tipo: "invocar_especial"; nivelMaximo: number };

export type MomentoActivacion =
  | "mano" // salsa jugada directo de la mano
  | "set" // activar carta boca abajo (salsa/travesura)
  | "giro" // efecto de giro de un antojito
  | "invocacion"; // efecto al entrar en juego

export interface Efecto {
  descripcion: string;
  accion: EfectoAccion;
  requiereObjetivo?: boolean; // si necesita seleccionar un antojito rival
}

// ---- Cartas ----

export interface AntojitoCard {
  id: string;
  kind: "antojito";
  nombre: string;
  clase: Clase;
  tipo: Tipo;
  nivel: number; // 1-10, define picor
  atk: number;
  def: number;
  descripcion: string;
  efectoGiro?: Efecto; // se activa al voltear boca arriba (invocación de giro)
  efectoInvocacion?: Efecto; // se activa al ser invocado boca arriba (normal o tributo)
  alJugarSalsa?: Efecto; // se activa cada vez que su dueño juega/activa una salsa
  alDestruirRival?: Efecto; // se activa cada vez que un antojito rival es destruido
}

export interface SalsaCard {
  id: string;
  kind: "salsa"; // hechizo
  nombre: string;
  descripcion: string;
  efecto: Efecto;
}

export interface TravesuraCard {
  id: string;
  kind: "travesura"; // trampa
  nombre: string;
  descripcion: string;
  efecto: Efecto;
}

export interface SazonCard {
  id: string;
  kind: "sazon"; // encantamiento
  fuerza: "fuerte" | "debil";
  nombre: string;
  descripcion: string;
  // Aura continua: se aplica mientras la carta esté en juego.
  // "fuerte" afecta a los antojitos de AMBOS jugadores; "debil" solo al dueño.
  auraBoost: { atk: number; def: number };
}

export type CardDef = AntojitoCard | SalsaCard | TravesuraCard | SazonCard;

// Una instancia jugable de una carta (copia con id único de instancia)
export interface CardInstance {
  instanceId: string;
  def: CardDef;
}

// ---- Campo ----

export interface FieldMonsterSlot {
  card: CardInstance;
  posicion: Posicion;
  bocaAbajo: boolean; // true = "set" sin invocar de giro todavía
  boostTemporal: { atk: number; def: number };
  yaAtaco: boolean;
  yaCambioPosicion: boolean;
  entroEsteTurno: boolean;
}

export interface FieldSpellTrapSlot {
  card: CardInstance;
  bocaAbajo: boolean;
}

export interface FieldSazonSlot {
  card: CardInstance;
}

export interface PlayerField {
  antojitos: (FieldMonsterSlot | null)[]; // 6
  salsas: (FieldSpellTrapSlot | null)[]; // 3
  travesuras: (FieldSpellTrapSlot | null)[]; // 3
  sazonFuerte: FieldSazonSlot | null; // afecta a ambos jugadores
  sazonDebil: FieldSazonSlot | null; // afecta solo a este jugador
}

export interface PlayerState {
  id: "A" | "B";
  nombre: string;
  puntosSabor: number;
  mano: CardInstance[];
  libreria: CardInstance[];
  botePasura: CardInstance[];
  campo: PlayerField;
  esIA: boolean;
}

export type Fase =
  | "robo"
  | "mantenimiento"
  | "principal1"
  | "batalla"
  | "principal2"
  | "final";

export interface TurnFlags {
  invocacionesNormales: number; // max 2
  invocacionTributoUsada: boolean;
  hechizosJugados: number; // max 3: cuenta salsas jugadas de la mano (boca arriba o puestas boca abajo)
  numeroTurno: number;
}

export interface GameState {
  jugadores: [PlayerState, PlayerState];
  turnoDe: 0 | 1;
  primerJugador: 0 | 1;
  fase: Fase;
  turno: TurnFlags;
  log: string[];
  ganador: "A" | "B" | "empate" | null;
  seleccion: {
    // selección pendiente de objetivo para un efecto o ataque
    pendiente: null | {
      tipo: "objetivo_efecto" | "objetivo_ataque";
      origen: string; // instanceId de la carta que originó la selección
    };
  };
  // Ataque declarado en espera de posible respuesta (travesura) antes de
  // calcular el daño.
  batallaPendiente: null | {
    atacanteSlot: number;
    objetivoSlot: number | null; // null = ataque directo
    cancelada: boolean;
  };
  // Invocación especial gratuita en espera de que el jugador elija (o
  // decline) una carta de su mano para colocarla en el campo.
  invocacionEspecialPendiente: null | {
    jugadorIdx: 0 | 1;
    nivelMaximo: number;
  };
}

// ---- Mazos ----

export interface DeckEntry {
  id: string; // id de una carta en ALL_CARDS
  cantidad: number;
}

export interface DeckList {
  id: string;
  nombre: string;
  descripcion: string;
  cartas: DeckEntry[];
}
