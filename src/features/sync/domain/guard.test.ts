import { describe, expect, it } from "vitest";
import type { Action } from "./decide";
import { guard, MAX_UNCONFIRMED_DELETES, PlannedAction } from "./guard";

const plan = (kind: Action["kind"], count: number, prefix = kind): PlannedAction[] =>
	Array.from({ length: count }, (_, i) => ({ path: `${prefix}/${i}.md`, action: { kind } as Action }));

describe("guard", () => {
	it("stopt de hele ronde bij één verdwenen rij", () => {
		const result = guard([...plan("upload", 3), ...plan("anomaly", 1), ...plan("delete-local", 1)], true);
		expect(result.kind).toBe("stop");
		if (result.kind === "stop") expect(result.paths).toEqual(["anomaly/0.md"]);
	});

	it("laat een paar verwijderingen gewoon door", () => {
		const result = guard([...plan("delete-local", MAX_UNCONFIRMED_DELETES), ...plan("upload", 2)], false);
		expect(result).toMatchObject({ kind: "run", held: [] });
		if (result.kind === "run") expect(result.actions).toHaveLength(MAX_UNCONFIRMED_DELETES + 2);
	});

	it("houdt veel verwijderingen tegen tot bevestiging, de rest gaat door", () => {
		const deletes = [...plan("delete-local", 8), ...plan("delete-remote", 5)];
		const result = guard([...deletes, ...plan("download", 2), ...plan("none", 4)], false);
		if (result.kind !== "run") throw new Error("verwacht run");
		expect(result.held).toHaveLength(13);
		expect(result.actions.map((a) => a.action.kind)).toEqual(["download", "download"]);
	});

	it("na bevestiging gaan ze door", () => {
		const result = guard(plan("delete-local", 30), true);
		if (result.kind !== "run") throw new Error("verwacht run");
		expect(result.actions).toHaveLength(30);
		expect(result.held).toEqual([]);
	});
});
