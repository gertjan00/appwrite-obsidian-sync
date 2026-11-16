import { DbTransaction, getDb } from "./index";

// De enige manier waarop use-cases de database raken: een transactie starten en de tx doorgeven aan data-functies.
export function transaction<T>(work: (tx: DbTransaction) => Promise<T>): Promise<T> {
	return getDb().transaction(work);
}
