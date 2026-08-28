import {
	App,
	Editor,
	Modal,
	Notice,
	Plugin,
	PluginSettingTab,
	Setting,
} from 'obsidian';

import { FcApiError, FcClient } from './api';
import {
	DEFAULT_SETTINGS,
	FALLBACK_OPTIONS,
	FallbackMode,
	FcPluginSettings,
	LAYOUT_OPTIONS,
	MODE_OPTIONS,
	ROMAN_OPTIONS,
	TARGET_OPTIONS,
} from './settings';

/** Settings as they come back from disk: partial, and possibly from an older version. */
type StoredSettings = Partial<FcPluginSettings> & { useFallbackOnFail?: boolean };

/**
 * Confirms before any text is forwarded to Google Translate. Mirrors the website, which
 * offers the fallback and waits rather than sending automatically. Dismissing the modal
 * counts as declining, so text never leaves on an accidental Escape.
 */
class GoogleFallbackModal extends Modal {
	private answered = false;

	constructor(
		app: App,
		private readonly respond: (useFallback: boolean) => void,
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		// titleEl rather than a heading element in contentEl: the review flags
		// hand-rolled headings, and titleEl has been on Modal since well before our
		// minAppVersion, unlike the newer setTitle() helper.
		this.titleEl.setText('Translation failed');
		contentEl.createEl('p', {
			text: 'FormattedChinese.com could not translate this text. It can be retried with Google Translate instead.',
		});
		contentEl.createEl('p', {
			text: 'That sends the text you selected to Google. Nothing else in your vault is sent.',
		});

		const buttons = contentEl.createDiv({ cls: 'modal-button-container' });
		buttons
			.createEl('button', { text: 'Cancel' })
			.addEventListener('click', () => this.answer(false));
		buttons
			.createEl('button', { text: 'Send to Google Translate', cls: 'mod-cta' })
			.addEventListener('click', () => this.answer(true));
	}

	private answer(useFallback: boolean): void {
		this.answered = true;
		this.respond(useFallback);
		this.close();
	}

	onClose(): void {
		this.contentEl.empty();
		if (!this.answered) {
			this.respond(false);
		}
	}
}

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
		// loadData() is typed any; narrow it here so the merge below is not an unsafe
		// assignment. StoredSettings also carries the legacy key we migrate from.
		const stored: StoredSettings = ((await this.loadData()) ?? {}) as StoredSettings;
		this.settings = Object.assign({}, DEFAULT_SETTINGS, stored);

		// Migrate the old boolean. Only `false` was ever a deliberate choice — it had to be
		// switched off — so it maps to 'never'. `true` was the shipped default, so it maps
		// to 'ask' rather than silently keeping automatic sends to Google.
		const legacy = stored.useFallbackOnFail;
		if (typeof legacy === 'boolean' && !('fallbackMode' in stored)) {
			this.settings.fallbackMode = legacy ? 'ask' : 'never';
			delete (this.settings as unknown as Record<string, unknown>).useFallbackOnFail;
			await this.saveSettings();
		}
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	private client(): FcClient {
		return new FcClient(this.settings, this.manifest.version);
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

	private confirmGoogleFallback(progress: Notice): Promise<boolean> {
		// Hide the progress notice while asking, so the modal is not competing with a
		// "working…" message that is no longer true.
		progress.hide();
		return new Promise((resolve) => {
			new GoogleFallbackModal(this.app, resolve).open();
		});
	}

	private async runFormat(text: string, apply: (plain: string) => void) {
		const notice = new Notice('Formatted Chinese: working…', 0);
		try {
			const plain = await this.client().formatText(text, {
				confirmGoogleFallback: () => this.confirmGoogleFallback(notice),
			});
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

		// Headings name the section, not the plugin — the tab is already titled
		// "Formatted Chinese", so repeating it here is redundant.
		new Setting(containerEl)
			.setName('Account')
			.setDesc(
				'Create a free account at formattedchinese.com, make an API key on /account (trial: limited jobs/day), then paste it below.',
			)
			.setHeading();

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
			.setName('API key (optional)')
			.setDesc(
				'Leave empty to use the free daily allowance, the same one the website ' +
					'gives. Add a key from your account at formattedchinese.com/account ' +
					'for a higher limit.',
			)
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

		new Setting(containerEl).setName('Formatting').setHeading();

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

		new Setting(containerEl).setName('Privacy').setHeading();

		new Setting(containerEl)
			.setName('Google Translate fallback')
			.setDesc(
				'If a translation fails, it can be retried with Google Translate, which sends that text to Google. Asking each time matches the website.',
			)
			.addDropdown((drop) => {
				for (const opt of FALLBACK_OPTIONS) {
					drop.addOption(opt.value, opt.label);
				}
				drop.setValue(this.plugin.settings.fallbackMode);
				drop.onChange(async (value) => {
					this.plugin.settings.fallbackMode = value as FallbackMode;
					await this.plugin.saveSettings();
				});
			});
	}
}
