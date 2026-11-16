import type { SessionState } from "../use-cases/session";

// Eén regel onderin: waar staat de plugin. Fouten vallen op; als alles goed is, staat er alleen de werkruimte.
export function statusText(state: SessionState): { text: string; isError: boolean } {
	switch (state.kind) {
		case "not-configured":
			return { text: "Niet ingesteld", isError: false };
		case "connecting":
			return { text: "Verbinden...", isError: false };
		case "failed":
			return { text: state.error, isError: true };
		case "connected":
			if (state.workspace) return { text: state.workspace.workspaceName, isError: false };
			if (state.workspaceError) return { text: state.workspaceError, isError: true };
			return { text: `Verbonden met ${state.database}, kies een werkruimte`, isError: false };
	}
}

export function renderStatusBar(el: HTMLElement, state: SessionState): void {
	const { text, isError } = statusText(state);
	el.setText(`Vault sync: ${text}`);
	el.toggleClass("mod-warning", isError);
}
