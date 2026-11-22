import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
	createTripStore,
	describeStoreError,
	type StoreConfig,
	type TripStore,
} from '../lib/store';
import type { TripDoc } from '../lib/types';

export type LoadState = 'loading' | 'ready' | 'missing' | 'error';
export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

const SAVE_DEBOUNCE_MS = 700;

function clone<T>(value: T): T {
	return typeof structuredClone === 'function'
		? structuredClone(value)
		: (JSON.parse(JSON.stringify(value)) as T);
}

export interface UseTrip {
	doc: TripDoc | null;
	store: TripStore;
	loadState: LoadState;
	saveState: SaveState;
	error: string | null;
	updatedAt: string | null;
	/** Apply an in-place change to the document and queue a save. */
	update: (mutator: (draft: TripDoc) => void) => void;
	/** Replace the document in state only — for instant feedback before a save. */
	setLocal: (next: TripDoc) => void;
	/** Replace the document and save it right away, skipping the debounce. */
	saveDoc: (next: TripDoc) => Promise<void>;
	/** Save right now, skipping the debounce. */
	saveNow: () => Promise<void>;
	/** Re-fetch from storage (used by the viewer to pick up other people's votes). */
	reload: (options?: { silent?: boolean }) => Promise<void>;
}

/**
 * Loads a trip, keeps it in component state, and autosaves edits with a short
 * debounce so typing a name does not fire one request per keystroke.
 *
 * Pass `initialDoc` when the page already fetched the trip while rendering on
 * the server: the island then paints immediately instead of flashing a spinner.
 */
export function useTrip(
	id: string,
	config: StoreConfig,
	options: { initialDoc?: TripDoc | null } = {},
): UseTrip {
	const store = useMemo(() => createTripStore(config), [config.sync]);
	const initialDoc = options.initialDoc ?? null;

	const [doc, setDoc] = useState<TripDoc | null>(initialDoc);
	const [loadState, setLoadState] = useState<LoadState>(initialDoc ? 'ready' : 'loading');
	const [saveState, setSaveState] = useState<SaveState>('idle');
	const [error, setError] = useState<string | null>(null);
	const [updatedAt, setUpdatedAt] = useState<string | null>(null);

	const docRef = useRef<TripDoc | null>(initialDoc);
	const timer = useRef<number | null>(null);
	const saving = useRef(false);
	const pending = useRef(false);
	const dirty = useRef(false);
	const started = useRef(false);

	const persist = useCallback(
		async (value: TripDoc) => {
			if (saving.current) {
				// A save is in flight; run again once it lands so we never write stale data.
				pending.current = true;
				return;
			}
			saving.current = true;
			setSaveState('saving');
			try {
				const record = await store.save(id, value);
				// Only "clean" if nothing newer was typed while this was in flight.
				if (docRef.current === value) dirty.current = false;
				setUpdatedAt(record.updatedAt);
				setSaveState('saved');
				setError(null);
			} catch (err) {
				setSaveState('error');
				setError(describeStoreError(err));
			} finally {
				saving.current = false;
				if (pending.current) {
					pending.current = false;
					const latest = docRef.current;
					if (latest) void persist(latest);
				}
			}
		},
		[store, id],
	);

	const update = useCallback((mutator: (draft: TripDoc) => void) => {
		const current = docRef.current;
		if (!current) return;
		const next = clone(current);
		mutator(next);
		docRef.current = next;
		dirty.current = true;
		setDoc(next);
		setSaveState('saving');

		if (timer.current !== null) window.clearTimeout(timer.current);
		timer.current = window.setTimeout(() => {
			timer.current = null;
			const latest = docRef.current;
			if (latest) void persist(latest);
		}, SAVE_DEBOUNCE_MS);
	}, [persist]);

	const saveNow = useCallback(async () => {
		if (timer.current !== null) {
			window.clearTimeout(timer.current);
			timer.current = null;
		}
		// Nothing changed since the last write — do not burn a request on every tab switch.
		if (!dirty.current) return;
		const latest = docRef.current;
		if (latest) await persist(latest);
	}, [persist]);

	const setLocal = useCallback((next: TripDoc) => {
		docRef.current = next;
		setDoc(next);
	}, []);

	const saveDoc = useCallback(
		async (next: TripDoc) => {
			if (timer.current !== null) {
				window.clearTimeout(timer.current);
				timer.current = null;
			}
			docRef.current = next;
			dirty.current = true;
			setDoc(next);
			await persist(next);
		},
		[persist],
	);

	const reload = useCallback(
		async (options: { silent?: boolean } = {}) => {
			if (!options.silent) setLoadState('loading');
			try {
				const record = await store.get(id);
				if (!record) {
					setLoadState('missing');
					return;
				}
				docRef.current = record.doc;
				setDoc(record.doc);
				setUpdatedAt(record.updatedAt);
				setLoadState('ready');
				setError(null);
			} catch (err) {
				setLoadState('error');
				setError(describeStoreError(err));
			}
		},
		[store, id],
	);

	useEffect(() => {
		// The server may have already handed us the document; still refresh once
		// silently so `updatedAt` and other people's last-second edits are current.
		if (started.current) return;
		started.current = true;
		void reload({ silent: Boolean(initialDoc) });
	}, [reload, initialDoc]);

	// Last chance to get the write out before the tab goes away.
	useEffect(() => {
		const onHide = () => {
			if (document.visibilityState === 'hidden') void saveNow();
		};
		window.addEventListener('pagehide', onHide);
		document.addEventListener('visibilitychange', onHide);
		return () => {
			window.removeEventListener('pagehide', onHide);
			document.removeEventListener('visibilitychange', onHide);
		};
	}, [saveNow]);

	return {
		doc,
		store,
		loadState,
		saveState,
		error,
		updatedAt,
		update,
		setLocal,
		saveDoc,
		saveNow,
		reload,
	};
}
