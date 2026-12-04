import { getDb } from "./db.js";
import { seedIfEmpty } from "./seed.js";

let promise;

export function ready() {
  if (!promise) {
    promise = (async () => {
      await getDb();
      await seedIfEmpty();
    })();
  }
  return promise;
}
