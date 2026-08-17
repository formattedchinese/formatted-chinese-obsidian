import {
	App,
	Editor,
	Notice,
	Plugin,
	PluginSettingTab,
	Setting,
} from 'obsidian';

import { FcApiError, FcClient } from './api';
import {
	DEFAULT_SETTINGS,
	FcPluginSettings,
	LAYOUT_OPTIONS,
	MODE_OPTIONS,
	ROMAN_OPTIONS,
	TARGET_OPTIONS,
} from './settings';

export default class FormattedChinesePlugin extends Plugin {
	settings: FcPluginSettings = DEFAULT_SETTINGS;

	async onload() {
		await this.loadSettings();

		this.addCommand({
			id: 'format-selection',
			name: 'Format selection',
			editorCallback: (editor: Editor) => {
				void this.formatSelection(editor);
			},
		});

		this.addCommand({
			id: 'format-note',
			name: 'Format entire note',
			editorCallback: (editor: Editor) => {
				void this.formatEntireNote(editor);
			},
		});

		this.addSettingTab(new FcSettingTab(this.app, this));
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	private client(): FcClient {
		return new FcClient(this.settings);
	}

	private async formatSelection(editor: Editor) {
		const selected = editor.getSelection();
		if (!selected.trim()) {
			new Notice('Select some text to format.');
			return;
		}
		await this.runFormat(selected, (plain) => {
			editor.replaceSelection(plain);
		});
	}

	private async formatEntireNote(editor: Editor) {
		const text = editor.getValue();
		if (!text.trim()) {
			new Notice('Note is empty.');
			return;
		}
		await this.runFormat(text, (plain) => {
			editor.setValue(plain);
		});
	}

	private async runFormat(text: string, apply: (plain: string) => void) {
		const notice = new Notice('Formatted Chinese: working…', 0);
		try {
			const plain = await this.client().formatText(text);
			apply(plain);
			new Notice('Formatted Chinese: done.');
		} catch (err) {
			const message =
				err instanceof FcApiError
					? err.message
					: err instanceof Error
						? err.message
						: String(err);
			new Notice(`Formatted Chinese: ${message}`, 8000);
			console.error(err);
		} finally {
			notice.hide();
		}
	}
}

class FcSettingTab extends PluginSettingTab {
	plugin: FormattedChinesePlugin;

	constructor(app: App, plugin: FormattedChinesePlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		containerEl.createEl('h2', { text: 'Formatted Chinese' });
		containerEl.createEl('p', {
			text: 'Create a free account at formattedchinese.com, make an API key on /account (trial: limited jobs/day), then paste it below.',
		});

		new Setting(containerEl)
			.setName('API base URL')
			.setDesc('Usually https://formattedchinese.com')
			.addText((text) =>
				text
					.setPlaceholder('https://formattedchinese.com')
					.setValue(this.plugin.settings.apiBase)
					.onChange(async (value) => {
						this.plugin.settings.apiBase = value.trim() || DEFAULT_SETTINGS.apiBase;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName('API key')
			.setDesc('Bearer key from /account (fc_live_…)')
			.addText((text) => {
				text.inputEl.type = 'password';
				text
					.setPlaceholder('fc_live_…')
					.setValue(this.plugin.settings.apiKey)
					.onChange(async (value) => {
						this.plugin.settings.apiKey = value.trim();
						await this.plugin.saveSettings();
					});
			});

		new Setting(containerEl)
			.setName('Target language')
			.addDropdown((drop) => {
				for (const opt of TARGET_OPTIONS) {
					drop.addOption(opt.value, opt.label);
				}
				drop.setValue(this.plugin.settings.target);
				drop.onChange(async (value) => {
					this.plugin.settings.target = value;
					await this.plugin.saveSettings();
				});
			});

		new Setting(containerEl)
			.setName('Layout')
			.addDropdown((drop) => {
				for (const opt of LAYOUT_OPTIONS) {
					drop.addOption(opt.value, opt.label);
				}
				drop.setValue(this.plugin.settings.layout);
				drop.onChange(async (value) => {
					this.plugin.settings.layout = value;
					await this.plugin.saveSettings();
				});
			});

		new Setting(containerEl)
			.setName('Romanization')
			.addDropdown((drop) => {
				for (const opt of ROMAN_OPTIONS) {
					drop.addOption(opt.value, opt.label);
				}
				drop.setValue(this.plugin.settings.romanization);
				drop.onChange(async (value) => {
					this.plugin.settings.romanization = value;
					await this.plugin.saveSettings();
				});
			});

		new Setting(containerEl)
			.setName('Translation mode')
			.addDropdown((drop) => {
				for (const opt of MODE_OPTIONS) {
					drop.addOption(opt.value, opt.label);
				}
				drop.setValue(this.plugin.settings.translationMode);
				drop.onChange(async (value) => {
					this.plugin.settings.translationMode = value;
					await this.plugin.saveSettings();
				});
			});

		new Setting(containerEl)
			.setName('Align romanization')
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.alignRoman).onChange(async (value) => {
					this.plugin.settings.alignRoman = value;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(containerEl)
			.setName('Show compounds')
			.setDesc('Hyphenate syllables within words')
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.showCompounds).onChange(async (value) => {
					this.plugin.settings.showCompounds = value;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(containerEl)
			.setName('Separators')
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.separators).onChange(async (value) => {
					this.plugin.settings.separators = value;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(containerEl)
			.setName('Flip order')
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.flipOrder).onChange(async (value) => {
					this.plugin.settings.flipOrder = value;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(containerEl)
			.setName('Use Google fallback')
			.setDesc('If local translation fails, retry once via the API fallback path')
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.useFallbackOnFail)
					.onChange(async (value) => {
						this.plugin.settings.useFallbackOnFail = value;
						await this.plugin.saveSettings();
					}),
			);
	}
}
