import { syncStatusText } from "@/features/sync";
import type { Session, SessionState } from "../use-cases/session";

// Eén regel onderin: waar staat de plugin. Fouten vallen op; als alles goed is, staat er de werkruimte en de sync.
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

export function renderStatusBar(el: HTMLElement, session: Session): void {
	const base = statusText(session.state);
	const workspaceOpen = session.state.kind === "connected" && session.state.workspace !== null;
	let text = base.text;
	let isError = base.isError;
	if (workspaceOpen) {
		const sync = session.syncStatus;
		if (!session.syncEnabled) text += " · sync uit";
		else if (sync) {
			const status = syncStatusText(sync);
			text += ` · ${status.text}`;
			isError = isError || status.isError;
		}
	}
	el.setText(`Vault sync: ${text}`);
	el.toggleClass("mod-warning", isError);
}
