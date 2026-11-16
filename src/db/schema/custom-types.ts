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

// rowversion: SQL Server verhoogt hem bij elke insert en update van de rij, over de hele database oplopend.
// In code een bigint. Nooit zelf beschrijven: drizzle zet bij een insert DEFAULT, bij een update laat je hem weg.
export const rowversionType = customType<{ data: bigint; driverData: Buffer }>({
	dataType() {
		return "rowversion";
	},
	toDriver(value: bigint): Buffer {
		const buffer = Buffer.alloc(8);
		buffer.writeBigUInt64BE(value);
		return buffer;
	},
	fromDriver(value: Buffer): bigint {
		if (!Buffer.isBuffer(value) || value.length !== 8) throw new Error("Ongeldige rowversion uit de database.");
		return value.readBigUInt64BE();
	},
});

// Een bewaarde rowversion-waarde (een gewone kolom kan geen rowversion zijn): binary(8), in code een bigint.
export const versionType = customType<{ data: bigint; driverData: Buffer }>({
	dataType() {
		return "binary(8)";
	},
	toDriver(value: bigint): Buffer {
		const buffer = Buffer.alloc(8);
		buffer.writeBigUInt64BE(value);
		return buffer;
	},
	fromDriver(value: Buffer): bigint {
		if (!Buffer.isBuffer(value) || value.length !== 8) throw new Error("Ongeldige versie uit de database.");
		return value.readBigUInt64BE();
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
