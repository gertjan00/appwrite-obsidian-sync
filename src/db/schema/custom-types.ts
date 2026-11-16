import { customType } from "drizzle-orm/mssql-core";

// Overgenomen uit zalmhuys-chat. Moet overeenkomen met wat het embedding-model levert (fase 4, knowledge).
export const VECTOR_DIMENSIONS = 1536;

// JSON in NVARCHAR(MAX). Fail fast als de waarde ontbreekt.
export const jsonType = <TData>() =>
	customType<{ data: TData; driverData: string }>({
		dataType() {
			return "NVARCHAR(MAX)";
		},
		toDriver(value: TData): string {
			return JSON.stringify(value);
		},
		fromDriver(value: string): TData {
			if (!value) throw new Error("Ongeldige JSON uit de database: lege waarde.");
			return JSON.parse(value) as TData;
		},
	});

// SQL Server 2025 VECTOR. Zoeken met VECTOR_DISTANCE in data/, altijd binnen de werkruimte-scope.
export const vectorType = customType<{ data: number[]; driverData: string }>({
	dataType() {
		return `VECTOR(${VECTOR_DIMENSIONS})`;
	},
	toDriver(value: number[]): string {
		if (value.length !== VECTOR_DIMENSIONS) {
			throw new Error(`Vector heeft ${value.length} dimensies, verwacht ${VECTOR_DIMENSIONS}.`);
		}
		return JSON.stringify(value);
	},
	fromDriver(value: string): number[] {
		if (!value) throw new Error("Ongeldige vector uit de database: lege waarde.");
		return JSON.parse(value) as number[];
	},
});
