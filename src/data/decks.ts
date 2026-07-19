import type { DeckList } from "../engine/types";
import { ALL_CARDS, getCardById } from "./cards";

export const MAX_COPIAS_POR_CARTA = 2;
export const MIN_CARTAS_POR_MAZO = 30;

// Mazo equilibrado: una copia de cada carta del catálogo. Sirve como mazo
// de referencia/neutral para probar contra los mazos temáticos.
export const MAZO_EQUILIBRADO: DeckList = {
  id: "equilibrado",
  nombre: "Equilibrado",
  descripcion: "Una copia de cada carta del catálogo. Mazo neutral de referencia.",
  cartas: ALL_CARDS.map((c) => ({ id: c.id, cantidad: 1 })),
};

// Control: pocos antojitos pero muy resistentes, mucha destrucción,
// robo de cartas y recuperación de puntos de sabor. Dos vigilantes reaccionan
// cada vez que un antojito rival es destruido (en batalla o por efecto):
// roban cartas o recuperan vida, premiando toda la remoción del mazo.
export const MAZO_CONTROL: DeckList = {
  id: "control",
  nombre: "Control",
  descripcion:
    "Antojitos defensivos y destrucción masiva. Los vigilantes roban cartas o recuperan vida cada vez que destruyes un antojito rival.",
  cartas: [
    { id: "ant-31", cantidad: 2 }, // Recolector de Sobras (roba 1 al destruir rival)
    { id: "ant-32", cantidad: 2 }, // Verdugo del Changarro (+500 vida al destruir rival)
    { id: "ant-03", cantidad: 2 }, // Quesadilla de Queso Solo (muro barato)
    { id: "ant-07", cantidad: 2 }, // Tamal Oaxaqueño (muro)
    { id: "ant-17", cantidad: 2 }, // Sope Especial de la Esquina (muro tributo)
    { id: "ant-21", cantidad: 2 }, // Tostada de Pata Legendaria (muro tributo)
    { id: "ant-19", cantidad: 2 }, // Gordita Suprema (finalizador)
    { id: "ant-25", cantidad: 1 }, // Tamal Ancestral Dorado (top end)
    { id: "ant-24", cantidad: 1 }, // Señor de las Salsas (remoción al voltear)
    { id: "sal-02", cantidad: 2 }, // Salsa Roja Explosiva
    { id: "sal-06", cantidad: 2 }, // Salsa que Quema Todo
    { id: "sal-04", cantidad: 2 }, // Salsa Agridulce
    { id: "sal-05", cantidad: 2 }, // Salsa Secreta de la Abuela
    { id: "tra-01", cantidad: 2 }, // Trampa del Comal Caliente
    { id: "tra-03", cantidad: 2 }, // Anafre Explosivo
    { id: "tra-06", cantidad: 2 }, // Repelente de Antojitos
    { id: "tra-05", cantidad: 2 }, // Mordida Traicionera
    { id: "saz-02", cantidad: 1 }, // Manteca Bendita (fuerte, +DEF ambos)
    { id: "saz-04", cantidad: 2 }, // Vapor Extra (débil, +DEF propio)
  ],
};

// Puras Magias: casi todo el mazo son salsas; los pocos antojitos son
// "conjuradores" cuyo efecto de giro imita un hechizo (daño o robo), y dos
// antojitos con sinergia real: reaccionan cada vez que juegas una salsa.
export const MAZO_PURAS_MAGIAS: DeckList = {
  id: "puras-magias",
  nombre: "Puras Magias",
  descripcion:
    "Casi todo son salsas. Los conjuradores reaccionan cada vez que juegas una: ganan ATK o queman al rival directamente.",
  cartas: [
    { id: "ant-27", cantidad: 2 }, // Aprendiz de Salsas (+300 ATK al jugar una salsa)
    { id: "ant-28", cantidad: 2 }, // Gran Hechicero de Salsas (200 de daño al jugar una salsa)
    { id: "ant-08", cantidad: 2 }, // Tostada Voladora (giro: roba 1)
    { id: "ant-09", cantidad: 2 }, // Vendedor de Salsa Picante (giro: daño 400)
    { id: "ant-13", cantidad: 2 }, // Taco de Canasta Fantasma (giro: daño 300)
    { id: "ant-24", cantidad: 1 }, // Señor de las Salsas (giro: destruye, finalizador)
    { id: "ant-03", cantidad: 2 }, // Quesadilla de Queso Solo (muro barato para proteger)
    { id: "sal-01", cantidad: 2 }, // Salsa Verde Turbo
    { id: "sal-02", cantidad: 2 }, // Salsa Roja Explosiva
    { id: "sal-03", cantidad: 2 }, // Salsa de Chile Habanero
    { id: "sal-04", cantidad: 2 }, // Salsa Agridulce
    { id: "sal-05", cantidad: 2 }, // Salsa Secreta de la Abuela
    { id: "sal-06", cantidad: 2 }, // Salsa que Quema Todo
    { id: "tra-01", cantidad: 2 }, // Trampa del Comal Caliente
    { id: "tra-02", cantidad: 2 }, // Salsa Escondida
    { id: "tra-04", cantidad: 2 }, // Doble Ración
    { id: "tra-05", cantidad: 1 }, // Mordida Traicionera
    { id: "saz-03", cantidad: 1 }, // Toque Casero
    { id: "saz-01", cantidad: 1 }, // Picante Total
  ],
};

// Mascotas: enjambre de antojitos pequeños y baratos que no requieren
// tributo. Dos de ellos invocan gratis a otra mascota de la mano al entrar
// en juego, y todos ganan fuerza en manada gracias a los sazones débiles.
export const MAZO_MASCOTAS: DeckList = {
  id: "mascotas",
  nombre: "Mascotas",
  descripcion:
    "Enjambre de antojitos pequeños. Algunos invocan gratis a otra mascota de tu mano al entrar en juego; los sazones potencian a toda la manada.",
  cartas: [
    { id: "ant-29", cantidad: 2 }, // Cachorro Guía (invoca gratis nivel ≤2)
    { id: "ant-30", cantidad: 2 }, // Mamá Gallina de Antojitos (invoca gratis nivel ≤3, tributo1)
    { id: "ant-01", cantidad: 2 }, // Chalupa Novata
    { id: "ant-02", cantidad: 2 }, // Taquito Novato
    { id: "ant-03", cantidad: 2 }, // Quesadilla de Queso Solo
    { id: "ant-04", cantidad: 2 }, // Elotero Madrugador
    { id: "ant-05", cantidad: 2 }, // Sope Chiquito
    { id: "ant-08", cantidad: 2 }, // Tostada Voladora (giro: roba 1, refuerzos)
    { id: "ant-10", cantidad: 2 }, // Mulita Rebelde
    { id: "ant-11", cantidad: 2 }, // Gordita de Chicharrón
    { id: "ant-12", cantidad: 2 }, // Taco al Pastor Furioso
    { id: "sal-05", cantidad: 2 }, // Salsa Secreta de la Abuela (recargar mano)
    { id: "sal-01", cantidad: 2 }, // Salsa Verde Turbo
    { id: "tra-04", cantidad: 2 }, // Doble Ración
    { id: "tra-01", cantidad: 2 }, // Trampa del Comal Caliente
    { id: "saz-03", cantidad: 2 }, // Toque Casero (+ATK a toda la manada)
    { id: "saz-04", cantidad: 2 }, // Vapor Extra (+DEF a toda la manada)
  ],
};

export const DECKS: DeckList[] = [
  MAZO_EQUILIBRADO,
  MAZO_CONTROL,
  MAZO_PURAS_MAGIAS,
  MAZO_MASCOTAS,
];

export function totalCartas(deck: DeckList): number {
  return deck.cartas.reduce((acc, e) => acc + e.cantidad, 0);
}

// Valida las reglas de construcción de mazo: mínimo de cartas, máximo de
// copias por carta y que todos los ids existan en el catálogo.
export function validarMazo(deck: DeckList): string[] {
  const errores: string[] = [];
  if (totalCartas(deck) < MIN_CARTAS_POR_MAZO) {
    errores.push(
      `El mazo "${deck.nombre}" tiene ${totalCartas(deck)} cartas, mínimo ${MIN_CARTAS_POR_MAZO}.`
    );
  }
  for (const entrada of deck.cartas) {
    if (entrada.cantidad > MAX_COPIAS_POR_CARTA) {
      errores.push(
        `"${deck.nombre}": ${entrada.id} tiene ${entrada.cantidad} copias, máximo ${MAX_COPIAS_POR_CARTA}.`
      );
    }
    try {
      getCardById(entrada.id);
    } catch {
      errores.push(`"${deck.nombre}": la carta ${entrada.id} no existe en el catálogo.`);
    }
  }
  return errores;
}
