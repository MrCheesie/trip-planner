import { useEffect, useState } from 'preact/hooks';
import type { Person, TripDoc } from '../lib/types';

const KEY_PREFIX = 'trip-planner:me:';

/**
 * "Which person am I?" — remembered per trip in localStorage so a viewer only
 * picks their name once, and votes land on the right person.
 */
export function useCurrentPerson(tripId: string, doc: TripDoc | null) {
	const [personId, setPersonId] = useState<string | null>(null);

	// Restore the remembered choice once the document is available.
	useEffect(() => {
		if (!doc || personId) return;
		try {
			const saved = localStorage.getItem(KEY_PREFIX + tripId);
			if (saved && doc.people.some((p) => p.id === saved)) {
				setPersonId(saved);
			}
		} catch {
			/* ignore */
		}
	}, [doc, tripId, personId]);

	const choose = (id: string | null) => {
		setPersonId(id);
		try {
			if (id) localStorage.setItem(KEY_PREFIX + tripId, id);
			else localStorage.removeItem(KEY_PREFIX + tripId);
		} catch {
			/* ignore */
		}
	};

	const me: Person | null = doc?.people.find((p) => p.id === personId) ?? null;

	return { personId, me, choose };
}
