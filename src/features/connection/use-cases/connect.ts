import mssql from "mssql";
import { fail, ok, Result } from "@/lib/result";
import { closeDatabase, openDatabase } from "../data/database";
import { connectionErrorMessage, connectionSettingsSchema, ConnectionSettings, parseServer } from "../domain/connection-settings";

export interface Connected {
	database: string;
	// migraties die bij dit verbinden zijn toegepast (leeg als de database al bij was)
	migrated: string[];
}

// Verbindt met de ingestelde database en brengt het schema bij. Verwachte fouten (instellingen incompleet,
// wachtwoord ontbreekt, inloggen of bereiken mislukt) komen terug als Result; al het andere gooit.
export async function connect(settings: ConnectionSettings, password: string | null): Promise<Result<Connected>> {
	const parsed = connectionSettingsSchema.safeParse(settings);
	if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Instellingen zijn niet compleet.");
	if (!password) return fail("Wachtwoord ontbreekt op dit apparaat.");

	const { host, instanceName } = parseServer(parsed.data.server);
	try {
		const { migrated } = await openDatabase({
			server: host,
			instanceName,
			port: parsed.data.port,
			database: parsed.data.database,
			user: parsed.data.user,
			password,
		});
		return ok({ database: parsed.data.database, migrated });
	} catch (error) {
		if (error instanceof mssql.ConnectionError) {
			const message = connectionErrorMessage(error.code);
			if (message) return fail(message);
		}
		throw error;
	}
}

export async function disconnect(): Promise<void> {
	await closeDatabase();
}
