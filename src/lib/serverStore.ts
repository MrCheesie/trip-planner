import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ApiError } from './api';
import { newId } from './id';
import {
	normaliseDoc,
	type TripDoc,
	type TripRecord,
	type TripSummary,
} from './types';

declare const process: { env: Record<string, string | undefined> } | undefined;

const TABLE = 'trips';

/**
 * Read the Supabase credentials on the server.
 *
 * `process.env` wins at runtime (Vercel injects env vars there); `import.meta.env`
 * is the fallback so `astro dev` picks up `.env`.
 *
 * The publishable key is used deliberately: it still goes through Row Level
 * Security, so a bug in a route cannot reach beyond what the policies allow.
 */
export function serverSupabaseConfig(): { url?: string; key?: string } {
	const proc = (typeof process !== 'undefined' ? process.env : {}) ?? {};
	const vite = import.meta.env as unknown as Record<string, string | undefined>;

	const pick = (...names: string[]) => {
		for (const name of names) {
			const value = proc[name] ?? vite[name];
			if (value && value.trim()) return value.trim();
		}
		return undefined;
	};

	return {
		url: pick('SUPABASE_URL', 'PUBLIC_SUPABASE_URL'),
		key: pick('SUPABASE_PUBLISHABLE_KEY', 'PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'),
	};
}

export function isSyncConfigured(): boolean {
	const { url, key } = serverSupabaseConfig();
	return Boolean(url && key);
}

let cached: SupabaseClient | null = null;

function db(): SupabaseClient {
	if (cached) return cached;
	const { url, key } = serverSupabaseConfig();
	if (!url || !key) {
		throw new ApiError(
			'Supabase is not configured. Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.',
			503,
			'not-configured',
		);
	}
	cached = createClient(url, key, {
		auth: { persistSession: false, autoRefreshToken: false },
	});
	return cached;
}

/** Translate a PostgREST error into something the UI can explain. */
function fail(error: { message: string; code?: string }): never {
	if (error.code === 'PGRST205' || error.code === '42P01') {
		throw new ApiError(
			'The `trips` table is missing. Run `supabase/schema.sql` in the Supabase SQL editor.',
			503,
			'table-missing',
		);
	}
	throw new ApiError(error.message, 502, error.code ?? 'database');
}

const toRecord = (row: { id: string; data: unknown; updated_at: string }): TripRecord => ({
	id: row.id,
	doc: normaliseDoc(row.data),
	updatedAt: row.updated_at,
});

const toSummary = (record: TripRecord): TripSummary => ({
	id: record.id,
	title: record.doc.title,
	startsAt: record.doc.startsAt,
	destination: record.doc.destination ?? '',
	peopleCount: record.doc.people.length,
	updatedAt: record.updatedAt,
});

export async function serverGetTrip(id: string): Promise<TripRecord | null> {
	const { data, error } = await db()
		.from(TABLE)
		.select('id,data,updated_at')
		.eq('id', id)
		.maybeSingle();

	if (error) fail(error);
	return data ? toRecord(data) : null;
}

export async function serverListTrips(ids: string[]): Promise<TripSummary[]> {
	if (ids.length === 0) return [];
	const { data, error } = await db()
		.from(TABLE)
		.select('id,data,updated_at')
		.in('id', ids);

	if (error) fail(error);
	const byId = new Map((data ?? []).map((row) => [row.id, toRecord(row)]));
	// Preserve the caller's order (most recently opened first).
	return ids
		.map((id) => byId.get(id))
		.filter((r): r is TripRecord => Boolean(r))
		.map(toSummary);
}

export async function serverCreateTrip(doc: TripDoc): Promise<TripRecord> {
	// Collisions are vanishingly rare, but retrying is cheaper than an error page.
	for (let attempt = 0; attempt < 5; attempt++) {
		const id = newId();
		const { data, error } = await db()
			.from(TABLE)
			.insert({ id, data: doc })
			.select('id,data,updated_at')
			.single();

		if (!error && data) return toRecord(data);
		// 23505 = unique_violation, i.e. id already taken: try another.
		if (error && error.code !== '23505') fail(error);
	}
	throw new ApiError('Could not find a free trip id.', 503, 'id-exhausted');
}

export async function serverSaveTrip(id: string, doc: TripDoc): Promise<TripRecord> {
	const { data, error } = await db()
		.from(TABLE)
		.upsert({ id, data: doc }, { onConflict: 'id' })
		.select('id,data,updated_at')
		.single();

	if (error) fail(error);
	return toRecord(data);
}

/**
 * Fetch a trip during server rendering so the page can carry a real <title> and
 * Open Graph description — the difference between a link that previews nicely
 * in a group chat and one that shows a bare URL.
 */
export async function fetchTripForMeta(id: string): Promise<TripDoc | null> {
	if (!isSyncConfigured()) return null;
	try {
		const record = await serverGetTrip(id);
		return record?.doc ?? null;
	} catch {
		// A meta-tag nicety is never worth failing the page over.
		return null;
	}
}
