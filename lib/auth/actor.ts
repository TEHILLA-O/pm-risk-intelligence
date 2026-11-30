import { AsyncLocalStorage } from "node:async_hooks";
import type { Role } from "@/lib/auth/types";

export type Actor = { id: string; role: Role; ip: string };

const storage = new AsyncLocalStorage<Actor>();

export function runWithActor<T>(actor: Actor, fn: () => Promise<T>): Promise<T> {
  return storage.run(actor, fn);
}

export function currentActor(): Actor {
  return storage.getStore() ?? { id: "system", role: "reader", ip: "" };
}
