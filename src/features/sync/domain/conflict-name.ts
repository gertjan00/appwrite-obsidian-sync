import { extensionOf } from "./content";

// "Map/Notitie.md" -> "Map/Notitie (conflict Gert Jan 2026-11-16 0914).md". De lokale versie krijgt deze naam; de
// versie uit de database komt op het oorspronkelijke pad. Bestaat de naam al, dan telt hij door: " 2", " 3", ...
export function conflictPath(path: string, memberName: string, at: Date, exists: (candidate: string) => boolean): string {
	const extension = extensionOf(path);
	const stem = extension ? path.slice(0, -(extension.length + 1)) : path;
	const suffix = extension ? `.${extension}` : "";
	const pad = (n: number): string => String(n).padStart(2, "0");
	const stamp = `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())} ${pad(at.getHours())}${pad(at.getMinutes())}`;
	const name = memberName.replace(/[\\/:*?"<>|]/g, "").trim();
	const base = `${stem} (conflict ${name} ${stamp})`;
	for (let n = 1; ; n++) {
		const candidate = `${base}${n === 1 ? "" : ` ${n}`}${suffix}`;
		if (!exists(candidate)) return candidate;
	}
}
