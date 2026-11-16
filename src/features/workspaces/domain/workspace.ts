import { z } from "zod";

export const workspaceNameSchema = z
	.string()
	.trim()
	.min(1, "Geef de werkruimte een naam.")
	.max(200, "Naam is te lang (max. 200 tekens).");

export const memberNameSchema = z.string().trim().min(1, "Vul je naam in.").max(100, "Naam is te lang (max. 100 tekens).");

// Goed leesbaar op licht en donker thema; volgorde = volgorde van uitdelen.
export const MEMBER_COLORS = [
	"#e5484d",
	"#3e63dd",
	"#30a46c",
	"#f76b15",
	"#8e4ec6",
	"#12a594",
	"#d6409f",
	"#ffb224",
] as const;

// De eerste kleur die nog niemand heeft; zijn ze allemaal op, dan opnieuw rond.
export function pickMemberColor(taken: readonly string[]): string {
	const free = MEMBER_COLORS.find((color) => !taken.includes(color));
	if (free) return free;
	const color = MEMBER_COLORS[taken.length % MEMBER_COLORS.length];
	if (!color) throw new Error("MEMBER_COLORS is leeg.");
	return color;
}
