import { requestUrl } from 'obsidian';

import type { FcPluginSettings } from './settings';

export class FcApiError extends Error {
	constructor(
		message: string,
		readonly status: number,
		readonly code?: string,
	) {
		super(message);
		this.name = 'FcApiError';
	}
}

export interface JobResult {
	html?: string;
	plain?: string;
	translated?: string;
	romanized?: string;
}

export interface JobResponse {
	id: string;
	status: string;
	progress?: number;
	phase?: string;
	error?: string | null;
	fallback_available?: boolean;
	result?: JobResult | null;
	access_token?: string;
}

interface ErrorBody {
	error?: { code?: string; message?: string };
}

export interface FormatOptions {
	/** Asked before any text is forwarded to Google Translate. Resolve false to decline. */
	confirmGoogleFallback?: () => Promise<boolean>;
}

function sleep(ms: number): Promise<void> {
	// window.setTimeout, not the bare global: the bare one is not reliable in Obsidian
	// popout windows.
	return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export class FcClient {
	/**
	 * Job id -> access token, for calls made without an API key.
	 *
	 * Anonymous jobs are owned by whoever holds the signed token the server returns at
	 * creation, not by a key. Without this the plugin could create a job and then be
	 * refused when polling for its own result.
	 */
	private readonly jobTokens = new Map<string, string>();

	constructor(
		private settings: FcPluginSettings,
		private readonly version = '0.0.0',
	) {}

	private baseUrl(): string {
		return this.settings.apiBase.replace(/\/+$/, '');
	}

	private headers(extra?: Record<string, string>): Record<string, string> {
		// No key is a valid state: the server serves an unauthenticated caller the same
		// daily allowance a website visitor gets. A key raises that allowance and ties
		// usage to an account. Requiring one up front cost this plugin every one of its
		// first twenty installs.
		const key = this.settings.apiKey.trim();
		const headers: Record<string, string> = {
			'X-FC-Client': `obsidian/${this.version}`,
			...extra,
		};
		if (key) {
			headers.Authorization = `Bearer ${key}`;
		}
		return headers;
	}

	/** The token proving ownership of an anonymous job, if we have one. */
	private tokenHeader(jobId: string): Record<string, string> {
		const token = this.jobTokens.get(jobId);
		return token && !this.settings.apiKey.trim() ? { 'X-Job-Token': token } : {};
	}

	private errorFromBody(status: number, body: unknown): FcApiError {
		const err = body as ErrorBody;
		const message = err?.error?.message || `HTTP ${status}`;
		return new FcApiError(message, status, err?.error?.code);
	}

	private async requestJson(
		method: string,
		path: string,
		opts?: { body?: string; headers?: Record<string, string> },
	): Promise<unknown> {
		const url = `${this.baseUrl()}${path}`;
		try {
			const res = await requestUrl({
				url,
				method,
				headers: this.headers(opts?.headers),
				body: opts?.body,
				throw: false,
			});
			let parsed: unknown = null;
			if (res.text) {
				try {
					parsed = JSON.parse(res.text);
				} catch {
					parsed = null;
				}
			}
			if (res.status < 200 || res.status >= 300) {
				throw this.errorFromBody(res.status, parsed);
			}
			return parsed;
		} catch (err) {
			if (err instanceof FcApiError) throw err;
			const message = err instanceof Error ? err.message : String(err);
			throw new FcApiError(message || 'Request failed.', 0);
		}
	}

	async createPreviewJob(text: string, idempotencyKey?: string): Promise<JobResponse> {
		const headers: Record<string, string> = { 'Content-Type': 'application/json' };
		if (idempotencyKey) {
			headers['Idempotency-Key'] = idempotencyKey.slice(0, 128);
		}
		const created = (await this.requestJson('POST', '/v1/jobs', {
			headers,
			body: JSON.stringify({
				input: { text },
				options: {
					target: this.settings.target,
					layout: this.settings.layout,
					romanization: this.settings.romanization,
					translation_mode: this.settings.translationMode,
					toggles: {
						separators: this.settings.separators,
						flip_order: this.settings.flipOrder,
						align_roman: this.settings.alignRoman,
						show_compounds: this.settings.showCompounds,
					},
				},
				output: 'preview',
			}),
		})) as JobResponse;
		if (created.id && created.access_token) {
			this.jobTokens.set(created.id, created.access_token);
		}
		return created;
	}

	async getJob(jobId: string): Promise<JobResponse> {
		return (await this.requestJson(
			'GET',
			`/v1/jobs/${encodeURIComponent(jobId)}`,
			{ headers: this.tokenHeader(jobId) },
		)) as JobResponse;
	}

	async continueFallback(jobId: string): Promise<JobResponse> {
		return (await this.requestJson(
			'POST',
			`/v1/jobs/${encodeURIComponent(jobId)}/continue`,
			{
				headers: { 'Content-Type': 'application/json', ...this.tokenHeader(jobId) },
				body: JSON.stringify({ use_fallback: true }),
			},
		)) as JobResponse;
	}

	async pollUntilDone(jobId: string): Promise<JobResponse> {
		const interval = Math.max(250, this.settings.pollIntervalMs);
		const deadline = Date.now() + Math.max(interval, this.settings.pollTimeoutMs);
		while (Date.now() < deadline) {
			const job = await this.getJob(jobId);
			if (job.status === 'completed' || job.status === 'failed') {
				return job;
			}
			await sleep(interval);
		}
		throw new FcApiError('Timed out waiting for Formatted Chinese job.', 0, 'timeout');
	}

	/**
	 * Create a preview job, poll, optionally continue with Google fallback.
	 * Returns plain formatted text.
	 */
	async formatText(text: string, opts?: FormatOptions): Promise<string> {
		const trimmed = text.trim();
		if (!trimmed) {
			throw new FcApiError('Select some text first.', 0);
		}

		let job = await this.createPreviewJob(trimmed);
		job = await this.pollUntilDone(job.id);

		let declinedFallback = false;
		if (job.status === 'completed' && job.fallback_available && !job.result) {
			// Forwarding to Google means the text leaves FormattedChinese.com, so in 'ask'
			// mode we never do it without confirmation — the same contract as the website.
			const mode = this.settings.fallbackMode;
			let useFallback = mode === 'always';
			if (mode === 'ask') {
				useFallback = opts?.confirmGoogleFallback
					? await opts.confirmGoogleFallback()
					: false;
			}
			if (useFallback) {
				job = await this.continueFallback(job.id);
				job = await this.pollUntilDone(job.id);
			} else {
				declinedFallback = true;
			}
		}

		if (job.status === 'failed') {
			throw new FcApiError(job.error || 'Job failed.', 0, 'failed');
		}

		const plain = job.result?.plain;
		if (!plain) {
			if (declinedFallback) {
				throw new FcApiError(
					'Translation failed and Google Translate was not used.',
					0,
					'fallback_declined',
				);
			}
			if (job.fallback_available) {
				throw new FcApiError(
					'Translation failed. Set “Google Translate fallback” to “Ask each time” in settings to be offered a retry.',
					0,
					'fallback_available',
				);
			}
			throw new FcApiError('Job completed with no plain text result.', 0);
		}
		return plain;
	}
}
