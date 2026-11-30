import { buildSeed } from "@/lib/store/seed";
import { emptyStore, type Store } from "@/lib/store/types";

type Bag = typeof globalThis & { __marlowRisk?: Store };

function bag(): Bag {
  return globalThis as Bag;
}

export function freshMemory(now = new Date()): Store {
  return { ...buildSeed(now), flags: { sheets: false, notion: false, tickets: false }, seq: 100 };
}

export function memoryStore(): Store {
  return bag().__marlowRisk ?? resetMemory();
}

export function resetMemory(now = new Date()): Store {
  const store = freshMemory(now);
  bag().__marlowRisk = store;
  return store;
}

export function blankMemory(): Store {
  const store = emptyStore();
  bag().__marlowRisk = store;
  return store;
}
