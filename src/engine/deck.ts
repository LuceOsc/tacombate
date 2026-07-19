import { getCardById } from "../data/cards";
import { validarMazo } from "../data/decks";
import type { CardInstance, DeckList } from "./types";
import { shuffle, nextId } from "./rng";

// Expande una lista de mazo (id + cantidad) en instancias de carta y las
// baraja. Lanza si el mazo no cumple las reglas de construcción (mínimo de
// cartas, máximo de copias por carta).
export function buildDeck(deckList: DeckList): CardInstance[] {
  const errores = validarMazo(deckList);
  if (errores.length > 0) {
    throw new Error(`Mazo inválido: ${errores.join(" ")}`);
  }
  const instances: CardInstance[] = [];
  for (const entrada of deckList.cartas) {
    const def = getCardById(entrada.id);
    for (let i = 0; i < entrada.cantidad; i++) {
      instances.push({ instanceId: nextId("card"), def });
    }
  }
  return shuffle(instances);
}
