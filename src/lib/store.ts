import { newId } from './id';
import { normaliseDoc, type TripDoc, type TripRecord, type TripSummary } from './types';

export type { TripRecord, TripSummary };

export type StoreMode = 'remote' | 'local';

export interface TripStore {
	mode: StoreMode;
	get(id: string): Promise<TripRecord | null>;
	getMany(ids: string[]): Promise<TripSummary[]>;
	create(doc: TripDoc): Promise<TripRecord>;
	save(id: string, doc: TripDoc): Promise<TripRecord>;
}

export class StoreError extends Error {
	code: string;
	constructor(message: string, code = 'unknown') {
		super(message);
		this.name = 'StoreError';
		this.code = code;
	}
}

const MINE_KEY = 'trip-planner:my-trips';
const LOCAL_PREFIX = 'trip-planner:trip:';
const API = '/api/trips';

/* ------------------------------------------------------- recent trips list -- */

/**
 * The homepage shows the trips opened on this device. That list is kept in
 * localStorage regardless of storage mode: it is a convenience, not data, so it
 * never needs to leave the browser.
 */
export function readMyTripIds(): string[] {
	try {
		const raw = localStorage.getItem(MINE_KEY);
		const parsed = raw ? JSON.parse(raw) : [];
		return Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [];
	} catch {
		return [];
	}
}

export function rememberTrip(id: string): void {
	try {
		const ids = readMyTripIds().filter((v) => v !== id);
		ids.unshift(id);
		localStorage.setItem(MINE_KEY, JSON.stringify(ids.slice(0, 24)));
	} catch {
		/* private mode, quota — not worth breaking a trip over */
	}
}

export function forgetTrip(id: string): void {
	try {
		const ids = readMyTripIds().filter((v) => v !== id);
		localStorage.setItem(MINE_KEY, JSON.stringify(ids));
	} catch {
		/* ignore */
	}
}

/* ------------------------------------------------------------------ remote -- */

/**
 * Talks to this site's own `/api/trips` routes. No Supabase key ever reaches the
 * browser — the server holds it and forwards only the trip itself.
 */
async function throwApiError(response: Response): Promise<never> {
	let message = `Request failed (${response.status})`;
	let code = String(response.status);

	try {
		const body = (await response.json()) as { error?: string; code?: string };
		if (typeof body?.error === 'string') message = body.error;
		if (typeof body?.code === 'string') code = body.code;
	} catch {
		/* HTML error page from the host — keep the generic message */
	}

	throw new StoreError(message, code);
}

const toRecord = (trip: TripRecord): TripRecord => ({
	id: trip.id,
	doc: normaliseDoc(trip.doc),
	updatedAt: trip.updatedAt,
});

function remoteStore(): TripStore {
	return {
		mode: 'remote',

		async get(id) {
			const response = await fetch(`${API}/${encodeURIComponent(id)}`, {
				headers: { accept: 'application/json' },
				cache: 'no-store',
			});
			if (response.status === 404) return null;
			if (!response.ok) await throwApiError(response);
			const body = (await response.json()) as { trip: TripRecord };
			return toRecord(body.trip);
		},

		async getMany(ids) {
			if (ids.length === 0) return [];
			const query = ids.map(encodeURIComponent).join(',');
			const response = await fetch(`${API}?ids=${query}`, {
				headers: { accept: 'application/json' },
				cache: 'no-store',
			});
			if (!response.ok) await throwApiError(response);
			const body = (await response.json()) as { trips: TripSummary[] };
			return body.trips;
		},

		async create(doc) {
			const response = await fetch(API, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ doc }),
			});
			if (!response.ok) await throwApiError(response);
			const body = (await response.json()) as { trip: TripRecord };
			return toRecord(body.trip);
		},

		async save(id, doc) {
			const response = await fetch(`${API}/${encodeURIComponent(id)}`, {
				method: 'PUT',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ doc }),
			});
			if (!response.ok) await throwApiError(response);
			const body = (await response.json()) as { trip: TripRecord };
			return toRecord(body.trip);
		},
	};
}

/* ------------------------------------------------------------------ local -- */

/**
 * Fallback used when the server has no Supabase credentials, so the app is still
 * fully usable (and demo-able) on a laptop with no backend. Same interface,
 * different shelf: one localStorage key per trip.
 */
function localStore(): TripStore {
	const read = (id: string): TripRecord | null => {
		try {
			const raw = localStorage.getItem(LOCAL_PREFIX + id);
			if (!raw) return null;
			const parsed = JSON.parse(raw) as { doc: unknown; updatedAt: string };
			return { id, doc: normaliseDoc(parsed.doc), updatedAt: parsed.updatedAt };
		} catch {
			return null;
		}
	};

	const write = (id: string, doc: TripDoc): TripRecord => {
		const record: TripRecord = { id, doc, updatedAt: new Date().toISOString() };
		try {
			localStorage.setItem(
				LOCAL_PREFIX + id,
				JSON.stringify({ doc, updatedAt: record.updatedAt }),
			);
		} catch {
			throw new StoreError('Browser storage is full or blocked.', 'local-write');
		}
		return record;
	};

	return {
		mode: 'local',

		async get(id) {
			return read(id);
		},

		async getMany(ids) {
			return ids
				.map(read)
				.filter((r): r is TripRecord => Boolean(r))
				.map((r) => ({
					id: r.id,
					title: r.doc.title,
					startsAt: r.doc.startsAt,
					destination: r.doc.destination ?? '',
					peopleCount: r.doc.people.length,
					updatedAt: r.updatedAt,
				}));
		},

		async create(doc) {
			const id = newId();
			rememberTrip(id);
			return write(id, doc);
		},

		async save(id, doc) {
			return write(id, doc);
		},
	};
}

/* ------------------------------------------------------------------ entry -- */

export interface StoreConfig {
	/** True when the server has Supabase credentials and can persist trips. */
	sync: boolean;
}

export function createTripStore(config: StoreConfig): TripStore {
	return config.sync ? remoteStore() : localStore();
}

export function describeStoreError(error: unknown): string {
	if (error instanceof StoreError) {
		switch (error.code) {
			case 'table-missing':
			case 'PGRST205':
			case '42P01':
				return 'The `trips` table is missing. Run `supabase/schema.sql` in the Supabase SQL editor.';
			case 'not-configured':
				return 'The server has no Supabase credentials. Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.';
			case 'too-large':
				return 'This trip is too big to save. Try removing some detail.';
			case 'bad-id':
				return 'That trip link is not valid.';
			case 'local-write':
				return 'Could not save locally — browser storage is full or blocked.';
			default:
				return error.message;
		}
	}
	if (error instanceof Error) return error.message;
	return 'Something went wrong.';
}
