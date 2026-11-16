import { App, SecretComponent, Setting } from "obsidian";
import { runAction } from "@/components/notify";
import { ConnectionSettings, parsePort } from "../domain/connection-settings";

export interface ConnectionSectionProps {
	app: App;
	// wordt hier direct aangepast; save() bewaart hem
	settings: ConnectionSettings;
	save(): Promise<void>;
	// korte status onder de kop, bijv. "Verbonden met vaultsync" of de foutmelding
	status: { text: string; isError: boolean };
	busy: boolean;
	connect(): Promise<void>;
}

export function renderConnectionSection(containerEl: HTMLElement, props: ConnectionSectionProps): void {
	const { settings } = props;
	const save = (): void => runAction(props.save);

	new Setting(containerEl).setName("Database").setHeading();

	const status = containerEl.createEl("p", { text: props.status.text, cls: "setting-item-description vault-sync-status" });
	if (props.status.isError) status.addClass("mod-warning");

	new Setting(containerEl)
		.setName("Server")
		.setDesc("Naam of adres, met \\INSTANTIE voor een benoemde instantie.")
		.addText((text) =>
			text
				.setPlaceholder("sql01\\SQLEXPRESS")
				.setValue(settings.server)
				.onChange((value) => {
					settings.server = value;
					save();
				}),
		);

	new Setting(containerEl)
		.setName("Poort")
		.setDesc("Leeg = standaard.")
		.addText((text) =>
			text
				.setPlaceholder("1433")
				.setValue(settings.port === null ? "" : String(settings.port))
				.onChange((value) => {
					const port = parsePort(value);
					text.inputEl.toggleClass("vault-sync-invalid", port === "invalid");
					if (port === "invalid") return;
					settings.port = port;
					save();
				}),
		);

	new Setting(containerEl).setName("Database").addText((text) =>
		text.setValue(settings.database).onChange((value) => {
			settings.database = value;
			save();
		}),
	);

	new Setting(containerEl).setName("Gebruiker").setDesc("SQL Server-login.").addText((text) =>
		text.setValue(settings.user).onChange((value) => {
			settings.user = value;
			save();
		}),
	);

	new Setting(containerEl)
		.setName("Wachtwoord")
		.setDesc("Blijft op dit apparaat.")
		.addComponent((el) =>
			new SecretComponent(props.app, el).setValue(settings.passwordSecret).onChange((value) => {
				settings.passwordSecret = value;
				save();
			}),
		);

	new Setting(containerEl).addButton((button) =>
		button
			.setButtonText(props.busy ? "Verbinden..." : "Verbinden")
			.setCta()
			.setDisabled(props.busy)
			.onClick(() => runAction(props.connect)),
	);
}
