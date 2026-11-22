/**
 * The shape of a trip.
 *
 * A whole trip is one JSON document stored in a single Supabase row
 * (`public.trips.data`). Everything is optional-ish and defensive on read so an
 * older document never crashes a newer build.
 */

export type TransportMode =
	/** Has a car and can take passengers. */
	| 'car'
	/** Needs a seat in someone else's car. */
	| 'passenger'
	/** Travelling separately, no car needed. */
	| 'solo'
	/** Getting there their own way, no seat needed. */
	| 'own-way';

export interface Person {
	id: string;
	name: string;
	transport: TransportMode;
	/** e.g. "Blue Swift". Only meaningful when transport === 'car'. */
	vehicleLabel?: string;
	/** Passenger seats, excluding the driver. Only for transport === 'car'. */
	seats?: number;
	/** Person.id of the driver whose car they ride in. null = not assigned. */
	carId?: string | null;
	/** Money this person has already put in (fuel, tickets, deposits). */
	paid: number;
	notes?: string;
}

export interface Step {
	id: string;
	title: string;
	/** "09:30" — free text so "morning" or "after lunch" also works. */
	time?: string;
	location?: string;
	/** Any URL; Google Maps links work best. */
	mapsUrl?: string;
	/** Free text: "Car 1", "Walk", "Metro line 3". */
	transport?: string;
	cost: number;
	notes?: string;
	/** Person.id[] of who is present for this step. */
	attendeeIds: string[];
}

/** A cost that does not belong to one step, e.g. fuel or parking. */
export interface Extra {
	id: string;
	label: string;
	amount: number;
}

export interface PollOption {
	id: string;
	label: string;
}

export interface PollVote {
	optionId: string;
	personId: string;
}

export interface Poll {
	id: string;
	question: string;
	kind: 'single' | 'multi';
	options: PollOption[];
	votes: PollVote[];
	closed?: boolean;
}

export interface TripDoc {
	version: 1;
	title: string;
	destination?: string;
	/** ISO 8601 timestamp. */
	startsAt: string;
	/** ISO 8601 timestamp. Optional — most outings are one day. */
	endsAt?: string;
	/** ISO 4217-ish code, or any symbol the group uses. */
	currency: string;
	notes?: string;
	people: Person[];
	steps: Step[];
	extras: Extra[];
	polls: Poll[];
}

export const TRANSPORT_LABELS: Record<TransportMode, string> = {
	car: 'Driving',
	passenger: 'Needs a seat',
	solo: 'Going solo',
	'own-way': 'Own way',
};

/* ------------------------------------------------------------ store types -- */

/** A trip as it comes back from storage. */
export interface TripRecord {
	id: string;
	doc: TripDoc;
	updatedAt: string;
}

/** Just enough to list a trip on the homepage. */
export interface TripSummary {
	id: string;
	title: string;
	startsAt: string;
	destination: string;
	peopleCount: number;
	updatedAt: string;
}

export function emptyDoc(partial: Partial<TripDoc> = {}): TripDoc {
	return {
		version: 1,
		title: 'New trip',
		destination: '',
		startsAt: new Date(Date.now() + 7 * 864e5).toISOString(),
		currency: 'INR',
		notes: '',
		people: [],
		steps: [],
		extras: [],
		polls: [],
		...partial,
	};
}

/**
 * Fill in anything a document from an older version might be missing, so the
 * UI can assume every array and number exists.
 */
export function normaliseDoc(raw: unknown): TripDoc {
	const d = (raw ?? {}) as Partial<TripDoc>;
	const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
	return {
		version: 1,
		title: typeof d.title === 'string' && d.title.trim() ? d.title : 'Untitled trip',
		destination: typeof d.destination === 'string' ? d.destination : '',
		startsAt: typeof d.startsAt === 'string' ? d.startsAt : new Date().toISOString(),
		endsAt: typeof d.endsAt === 'string' ? d.endsAt : undefined,
		currency: typeof d.currency === 'string' && d.currency ? d.currency : 'INR',
		notes: typeof d.notes === 'string' ? d.notes : '',
		people: (Array.isArray(d.people) ? d.people : []).map((p) => ({
			id: p.id,
			name: p.name ?? 'Someone',
			transport: p.transport ?? 'passenger',
			vehicleLabel: p.vehicleLabel,
			seats: typeof p.seats === 'number' ? p.seats : 0,
			carId: p.carId ?? null,
			paid: num(p.paid),
			notes: p.notes,
		})),
		steps: (Array.isArray(d.steps) ? d.steps : []).map((s) => ({
			id: s.id,
			title: s.title ?? 'Step',
			time: s.time ?? '',
			location: s.location ?? '',
			mapsUrl: s.mapsUrl ?? '',
			transport: s.transport ?? '',
			cost: num(s.cost),
			notes: s.notes ?? '',
			attendeeIds: Array.isArray(s.attendeeIds) ? s.attendeeIds : [],
		})),
		extras: (Array.isArray(d.extras) ? d.extras : []).map((e) => ({
			id: e.id,
			label: e.label ?? 'Extra',
			amount: num(e.amount),
		})),
		polls: (Array.isArray(d.polls) ? d.polls : []).map((p) => ({
			id: p.id,
			question: p.question ?? 'Poll',
			kind: p.kind === 'multi' ? 'multi' : 'single',
			options: Array.isArray(p.options) ? p.options : [],
			votes: Array.isArray(p.votes) ? p.votes : [],
			closed: Boolean(p.closed),
		})),
	};
}
