import { z } from "zod";

// Hoe de plugin SQL Server bereikt. Staat in data.json (gedeeld met de vault); het wachtwoord zelf staat per
// apparaat in Obsidian secretStorage, hier alleen de naam van dat geheim.
export const connectionSettingsSchema = z.object({
	// "host" of "host\INSTANTIE"
	server: z.string().trim().min(1, "Vul de server in."),
	// null = standaardpoort (1433), of opzoeken via SQL Server Browser bij een benoemde instantie
	port: z.number().int().min(1).max(65535).nullable(),
	database: z.string().trim().min(1, "Vul de database in."),
	user: z.string().trim().min(1, "Vul de gebruiker in."),
	passwordSecret: z.string().trim().min(1, "Kies het wachtwoord."),
});

export type ConnectionSettings = z.infer<typeof connectionSettingsSchema>;

export const EMPTY_CONNECTION_SETTINGS: ConnectionSettings = {
	server: "",
	port: null,
	database: "",
	user: "",
	passwordSecret: "",
};

export interface ServerAddress {
	host: string;
	instanceName: string | null;
}

export function parseServer(input: string): ServerAddress {
	const [host, instance, ...rest] = input.trim().split("\\");
	if (!host || rest.length > 0) throw new Error(`Ongeldige server: ${input}`);
	return { host, instanceName: instance ? instance : null };
}

export function parsePort(input: string): number | null | "invalid" {
	const trimmed = input.trim();
	if (trimmed === "") return null;
	if (!/^\d+$/.test(trimmed)) return "invalid";
	const port = Number(trimmed);
	return port >= 1 && port <= 65535 ? port : "invalid";
}

// mssql/tedious-foutcodes die de gebruiker zelf kan oplossen. Andere codes zijn onverwacht en gooien.
const CONNECTION_ERRORS: Record<string, string> = {
	ELOGIN: "Inloggen mislukt. Controleer gebruiker, wachtwoord en database.",
	ESOCKET: "Server niet bereikbaar. Controleer server en poort.",
	ETIMEOUT: "Server reageert niet.",
	EINSTLOOKUP: "Instantie niet gevonden. Staat SQL Server Browser aan?",
};

export function connectionErrorMessage(code: string | undefined): string | null {
	return code === undefined ? null : (CONNECTION_ERRORS[code] ?? null);
}
