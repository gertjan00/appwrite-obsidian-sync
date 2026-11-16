import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const alias = {
	"@": fileURLToPath(new URL("./src", import.meta.url)),
	// alleen types in het npm-pakket; zie tests/obsidian-stub.ts
	obsidian: fileURLToPath(new URL("./tests/obsidian-stub.ts", import.meta.url)),
};
const define = { __DEV__: "false" };

// Twee soorten tests (zie CLAUDE.md, "Tests"):
//   unit         pure logica (domain/, lib/), geen database. `npm test`.
//   integration  echte use-cases tegen de TESTdatabase (<DB_NAME>_test, nooit de ontwikkeldatabase). global-setup.ts
//                zet hem per run klaar: aanmaken als hij ontbreekt, alle tabellen weg, migraties opnieuw.
// Per test 5 s: een test die daar tegenaan zit is een fout in de test of de code. Verhoog hem niet.
export default defineConfig({
	resolve: { alias },
	define,
	test: {
		projects: [
			{
				resolve: { alias },
				define,
				test: {
					name: "unit",
					environment: "node",
					include: ["src/**/*.test.ts"],
					testTimeout: 5_000,
				},
			},
			{
				resolve: { alias },
				define,
				test: {
					name: "integration",
					environment: "node",
					include: ["tests/integration/**/*.int.test.ts"],
					globalSetup: ["tests/integration/global-setup.ts"],
					setupFiles: ["tests/integration/setup.ts"],
					// parallel: elke test maakt zijn eigen werkruimte (builders.ts)
					fileParallelism: true,
					testTimeout: 5_000,
					hookTimeout: 10_000,
				},
			},
		],
	},
});
