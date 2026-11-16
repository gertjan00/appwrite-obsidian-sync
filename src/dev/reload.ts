import { Notice, Plugin } from "obsidian";

// Alleen in de dev-build (`npm run dev`): esbuild zet __DEV__ op true en kopieert elke build naar de
// pluginmap in de vault. Deze lus ziet dat main.js, manifest.json of styles.css veranderd is en
// herlaadt de plugin. In de productiebuild is __DEV__ false en valt dit bestand weg (tree shaking).
//
// Gebruikt de interne API app.plugins (niet in obsidian.d.ts). disablePlugin/enablePlugin zonder
// "AndSave" veranderen community-plugins.json niet, dus er gaat niets via SharePoint naar collega's.
declare const __DEV__: boolean;
export const IS_DEV_BUILD: boolean = __DEV__;

const WATCHED_FILES = ["main.js", "manifest.json", "styles.css"] as const;
const CHECK_INTERVAL_MS = 1000;

interface InternalPlugins {
	disablePlugin(id: string): Promise<void>;
	enablePlugin(id: string): Promise<boolean>;
}

function internalPlugins(plugin: Plugin): InternalPlugins {
	const plugins: unknown = Reflect.get(plugin.app, "plugins");
	if (
		typeof plugins !== "object" ||
		plugins === null ||
		typeof Reflect.get(plugins, "disablePlugin") !== "function" ||
		typeof Reflect.get(plugins, "enablePlugin") !== "function"
	) {
		throw new Error("app.plugins heeft geen disablePlugin/enablePlugin meer: dev-reload werkt niet met deze Obsidian-versie.");
	}
	return plugins as InternalPlugins;
}

async function fingerprint(plugin: Plugin): Promise<string> {
	const dir = plugin.manifest.dir;
	if (!dir) throw new Error("manifest.dir ontbreekt: kan de pluginmap niet vinden.");
	const parts: string[] = [];
	for (const file of WATCHED_FILES) {
		const stat = await plugin.app.vault.adapter.stat(`${dir}/${file}`);
		parts.push(stat ? `${stat.mtime}:${stat.size}` : "-");
	}
	return parts.join("|");
}

export async function startDevReload(plugin: Plugin): Promise<void> {
	const plugins = internalPlugins(plugin);
	const id = plugin.manifest.id;
	const initial = await fingerprint(plugin);
	let previous = initial;
	let reloading = false;

	const check = async (): Promise<void> => {
		const current = await fingerprint(plugin);
		// pas herladen als de bestanden een ronde stil staan: de build kopieert ze na elkaar
		const changedAndSettled = current !== initial && current === previous;
		previous = current;
		if (!changedAndSettled || reloading) return;
		reloading = true;
		console.info(`[dev] ${id} is opnieuw gebouwd, herladen...`);
		await plugins.disablePlugin(id);
		await plugins.enablePlugin(id);
	};

	plugin.registerInterval(
		window.setInterval(() => {
			if (reloading) return;
			check().catch((error: unknown) => {
				reloading = true;
				new Notice(`Dev-reload mislukt: ${error instanceof Error ? error.message : String(error)}`);
				throw error;
			});
		}, CHECK_INTERVAL_MS),
	);
}
