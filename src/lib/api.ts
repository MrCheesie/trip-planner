/** Shared helpers for the JSON API routes. Server-only — never import from an island. */

import { normaliseDoc, type TripDoc } from './types';

export class ApiError extends Error {
	status: number;
	code: string;

	constructor(message: string, status = 500, code = 'error') {
		super(message);
		this.name = 'ApiError';
		this.status = status;
		this.code = code;
	}
}

export function jsonResponse(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: {
			'Content-Type': 'application/json; charset=utf-8',
			// Trip data is per-link and changes often; never let a CDN or proxy keep it.
			'Cache-Control': 'no-store, max-age=0',
		},
	});
}

export function errorResponse(error: unknown): Response {
	if (error instanceof ApiError) {
		return jsonResponse({ error: error.message, code: error.code }, error.status);
	}
	const message = error instanceof Error ? error.message : 'Unexpected error';
	return jsonResponse({ error: message, code: 'internal' }, 500);
}

/** Trip ids are short, lowercase, and look-alike free. Anything else is not ours. */
export const ID_PATTERN = /^[a-z0-9]{4,32}$/;

export function isValidId(value: unknown): value is string {
	return typeof value === 'string' && ID_PATTERN.test(value);
}

/** Roughly 300 KB of JSON — far more than any real trip, small enough to refuse abuse. */
export const MAX_DOC_BYTES = 300_000;

/**
 * Read and sanitise a trip document from a request body.
 *
 * Everything here is untrusted input: a client could post anything. `normaliseDoc`
 * rebuilds the document field by field, so unknown keys are dropped and missing
 * arrays become empty ones.
 */
export async function readDocBody(request: Request): Promise<TripDoc> {
	const declared = Number(request.headers.get('content-length') ?? 0);
	if (declared > MAX_DOC_BYTES) {
		throw new ApiError('This trip is too large to save.', 413, 'too-large');
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		throw new ApiError('Request body must be JSON.', 400, 'bad-json');
	}

	const raw = (body as { doc?: unknown } | null)?.doc;
	if (!raw || typeof raw !== 'object') {
		throw new ApiError('Request body must be `{ "doc": { ... } }`.', 400, 'bad-request');
	}

	const doc = normaliseDoc(raw);
	if (JSON.stringify(doc).length > MAX_DOC_BYTES) {
		throw new ApiError('This trip is too large to save.', 413, 'too-large');
	}
	return doc;
}
