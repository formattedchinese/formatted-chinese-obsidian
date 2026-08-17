export interface FcPluginSettings {
	apiBase: string;
	apiKey: string;
	target: string;
	layout: string;
	romanization: string;
	translationMode: string;
	separators: boolean;
	flipOrder: boolean;
	alignRoman: boolean;
	showCompounds: boolean;
	useFallbackOnFail: boolean;
	pollIntervalMs: number;
	pollTimeoutMs: number;
}

export const DEFAULT_SETTINGS: FcPluginSettings = {
	apiBase: 'https://formattedchinese.com',
	apiKey: '',
	target: 'en',
	layout: 'vertical_split',
	romanization: 'pinyin',
	translationMode: 'by_paragraph',
	separators: false,
	flipOrder: false,
	alignRoman: true,
	showCompounds: false,
	useFallbackOnFail: true,
	pollIntervalMs: 1000,
	pollTimeoutMs: 300000,
};

export const TARGET_OPTIONS: { value: string; label: string }[] = [
	{ value: '', label: 'Auto / default' },
	{ value: 'en', label: 'English' },
	{ value: 'zh-TW', label: 'Chinese (Traditional)' },
	{ value: 'zh-CN', label: 'Chinese (Simplified)' },
	{ value: 'zh-HK', label: 'Chinese (Hong Kong)' },
	{ value: 'it', label: 'Italian' },
	{ value: 'ja', label: 'Japanese' },
	{ value: 'es', label: 'Spanish' },
	{ value: 'fr', label: 'French' },
	{ value: 'ru', label: 'Russian' },
];

export const LAYOUT_OPTIONS: { value: string; label: string }[] = [
	{ value: 'stacked_lines', label: 'Stacked lines' },
	{ value: 'vertical_split', label: 'Vertical split' },
	{ value: 'horizontal_split', label: 'Horizontal split' },
	{ value: 'three_section', label: 'Three section' },
	{ value: 'translation_only', label: 'Translation only' },
];

export const ROMAN_OPTIONS: { value: string; label: string }[] = [
	{ value: 'pinyin', label: 'Pinyin' },
	{ value: 'jyutping', label: 'Jyutping' },
	{ value: 'yale', label: 'Yale' },
	{ value: 'yale_tone', label: 'Yale (tone numbers)' },
];

export const MODE_OPTIONS: { value: string; label: string }[] = [
	{ value: 'by_paragraph', label: 'By paragraph' },
	{ value: 'line_by_line', label: 'Line by line' },
	{ value: 'whole_text', label: 'Whole text' },
];
