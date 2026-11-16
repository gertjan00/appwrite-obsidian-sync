// Verwachte fouten (verbinding mislukt, naam al in gebruik, conflict) komen terug als Result; onverwachte
// fouten gooien. De UI toont `error` letterlijk, dus houd hem kort en in het Nederlands.
export type Result<T = void> = { ok: true; value: T } | { ok: false; error: string };

export function ok(): Result<void>;
export function ok<T>(value: T): Result<T>;
export function ok<T>(value?: T): Result<T | undefined> {
	return { ok: true, value };
}

export function fail<T = never>(error: string): Result<T> {
	return { ok: false, error };
}
