import mssql from "mssql";

// SQL Server-foutnummers voor een dubbele sleutel (unique constraint / unique index).
const UNIQUE_VIOLATION = new Set([2627, 2601]);

// Drizzle verpakt de mssql-fout in een DrizzleQueryError (cause); loop de keten af.
function requestErrors(error: unknown): mssql.RequestError[] {
	const found: mssql.RequestError[] = [];
	let current: unknown = error;
	while (current instanceof Error) {
		if (current instanceof mssql.RequestError) found.push(current);
		current = current.cause;
	}
	return found;
}

export function isUniqueViolation(error: unknown): boolean {
	return requestErrors(error).some((e) => e.number !== undefined && UNIQUE_VIOLATION.has(e.number));
}
