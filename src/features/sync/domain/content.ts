// Hoe een bestand in de database staat. Tekst als nvarchar (leesbaar en later doorzoekbaar), de rest als bytes.
// Tekst alleen als de bytes geldige UTF-8 zijn: dan geeft terugschrijven exact dezelfde bytes (en checksum).
// Een .md in een andere codering gaat dus gewoon als binair mee, zonder dat er iets verandert.

export type FileKind = "text" | "binary";

export type StoredContent = { kind: "text"; text: string } | { kind: "binary"; bytes: Uint8Array };

const TEXT_EXTENSIONS = new Set(["md", "txt", "canvas", "json", "csv", "css", "js", "jsx", "ts", "html", "xml", "yaml", "yml", "base", "svg"]);

export function extensionOf(path: string): string {
	const name = path.slice(path.lastIndexOf("/") + 1);
	const dot = name.lastIndexOf(".");
	return dot <= 0 ? "" : name.slice(dot + 1).toLowerCase();
}

const strictUtf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const encoder = new TextEncoder();

export function toStoredContent(path: string, bytes: Uint8Array): StoredContent {
	if (TEXT_EXTENSIONS.has(extensionOf(path))) {
		try {
			const text = strictUtf8.decode(bytes);
			// controle: terug naar bytes moet exact hetzelfde opleveren, anders binair
			if (sameBytes(encoder.encode(text), bytes)) return { kind: "text", text };
		} catch (error) {
			if (!(error instanceof TypeError)) throw error;
			// geen geldige UTF-8: binair opslaan
		}
	}
	return { kind: "binary", bytes };
}

export function toBytes(content: StoredContent): Uint8Array {
	return content.kind === "text" ? encoder.encode(content.text) : content.bytes;
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
	if (a.length !== b.length) return false;
	for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
	return true;
}
