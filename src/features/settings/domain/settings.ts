import { z } from "zod";
import { EMPTY_CONNECTION_SETTINGS } from "@/features/connection";

// Wat in data.json staat (gedeeld met de vault via SharePoint). Mag onvolledig zijn terwijl iemand typt; de
// echte controle zit in connect(). Onbekende sleutels (zoals die van de oude Appwrite-versie) vallen weg.
const storedConnectionSchema = z.object({
	server: z.string().default(""),
	port: z.number().int().nullable().default(null),
	database: z.string().default(""),
	user: z.string().default(""),
	passwordSecret: z.string().default(""),
});

export const pluginSettingsSchema = z.object({
	connection: storedConnectionSchema.default(EMPTY_CONNECTION_SETTINGS),
});

export type PluginSettings = z.infer<typeof pluginSettingsSchema>;

export function parseSettings(data: unknown): PluginSettings {
	return pluginSettingsSchema.parse(data ?? {});
}

export function isConnectionFilledIn(settings: PluginSettings): boolean {
	const { server, database, user, passwordSecret } = settings.connection;
	return [server, database, user, passwordSecret].every((value) => value.trim() !== "");
}
