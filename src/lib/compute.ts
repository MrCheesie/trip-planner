import type { Person, TripDoc } from './types';

/* ------------------------------------------------------------------ money -- */

export interface MoneyRow {
	person: Person;
	/** Even share of the trip total. */
	share: number;
	/** What they have already put in. */
	paid: number;
	/** positive = owed money back, negative = owes money. */
	balance: number;
}

export interface Settlement {
	from: Person;
	to: Person;
	amount: number;
}

export interface MoneySummary {
	stepsTotal: number;
	extrasTotal: number;
	total: number;
	perPerson: number;
	count: number;
	rows: MoneyRow[];
	settlements: Settlement[];
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Split the trip total evenly across everyone, then work out who is up and who
 * is down based on what they have already paid, and the shortest list of
 * payments that settles the group.
 */
export function summariseMoney(doc: TripDoc): MoneySummary {
	const stepsTotal = doc.steps.reduce((sum, s) => sum + (Number(s.cost) || 0), 0);
	const extrasTotal = doc.extras.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
	const total = round2(stepsTotal + extrasTotal);
	const count = doc.people.length;
	const perPerson = count > 0 ? round2(total / count) : 0;

	const rows: MoneyRow[] = doc.people.map((person) => {
		const paid = round2(Number(person.paid) || 0);
		return { person, share: perPerson, paid, balance: round2(paid - perPerson) };
	});

	return { stepsTotal, extrasTotal, total, perPerson, count, rows, settlements: settle(rows) };
}

/**
 * Greedy debt settlement: repeatedly pair the biggest debtor with the biggest
 * creditor. Not provably the absolute minimum number of transfers, but within
 * one payment of it for group sizes this app cares about, and trivial to
 * explain to a group chat.
 */
export function settle(rows: MoneyRow[]): Settlement[] {
	const debtors = rows
		.filter((r) => r.balance < -0.005)
		.map((r) => ({ person: r.person, amount: -r.balance }))
		.sort((a, b) => b.amount - a.amount);
	const creditors = rows
		.filter((r) => r.balance > 0.005)
		.map((r) => ({ person: r.person, amount: r.balance }))
		.sort((a, b) => b.amount - a.amount);

	const out: Settlement[] = [];
	let i = 0;
	let j = 0;
	let guard = 0;
	while (i < debtors.length && j < creditors.length && guard++ < 1000) {
		const amount = round2(Math.min(debtors[i].amount, creditors[j].amount));
		if (amount > 0.005) {
			out.push({ from: debtors[i].person, to: creditors[j].person, amount });
		}
		debtors[i].amount = round2(debtors[i].amount - amount);
		creditors[j].amount = round2(creditors[j].amount - amount);
		if (debtors[i].amount <= 0.005) i++;
		if (creditors[j].amount <= 0.005) j++;
	}
	return out;
}

export function formatMoney(amount: number, currency: string): string {
	const rounded = round2(amount);
	try {
		return new Intl.NumberFormat(undefined, {
			style: 'currency',
			currency,
			maximumFractionDigits: rounded % 1 === 0 ? 0 : 2,
		}).format(rounded);
	} catch {
		// Currency is a symbol or something Intl does not know.
		return `${currency}${rounded}`;
	}
}

/* -------------------------------------------------------------- transport -- */

export interface CarGroup {
	driver: Person;
	label: string;
	/** Passenger seats, excluding the driver. */
	seats: number;
	riders: Person[];
	overCapacity: boolean;
}

export interface TransportPlan {
	cars: CarGroup[];
	solo: Person[];
	ownWay: Person[];
	/** Wants a seat, but is not in anyone's car. */
	unassigned: Person[];
	warnings: string[];
}

/**
 * Group everyone by how they are travelling.
 *
 * "Needs a seat" people are matched to cars by `carId`. Anything unassigned is
 * surfaced instead of silently dropped, because a person with no ride is
 * exactly the thing a trip planner has to shout about.
 */
export function planTransport(doc: TripDoc): TransportPlan {
	const drivers = doc.people.filter((p) => p.transport === 'car');
	const driverIds = new Set(drivers.map((d) => d.id));

	const cars: CarGroup[] = drivers.map((driver) => {
		const riders = doc.people.filter((p) => p.transport === 'passenger' && p.carId === driver.id);
		const seats = Math.max(0, Number(driver.seats) || 0);
		return {
			driver,
			label: driver.vehicleLabel?.trim() || `${driver.name}'s car`,
			seats,
			riders,
			overCapacity: riders.length > seats,
		};
	});

	const unassigned = doc.people.filter(
		(p) =>
			p.transport === 'passenger' &&
			(!p.carId || !driverIds.has(p.carId)),
	);

	const warnings: string[] = [];
	for (const car of cars) {
		if (car.overCapacity) {
			warnings.push(
				`${car.label} has ${car.riders.length} riders but only ${car.seats} seats.`,
			);
		}
	}
	for (const person of unassigned) {
		warnings.push(`${person.name} still needs a seat.`);
	}

	return {
		cars,
		solo: doc.people.filter((p) => p.transport === 'solo'),
		ownWay: doc.people.filter((p) => p.transport === 'own-way'),
		unassigned,
		warnings,
	};
}

/**
 * Fill cars in order, first come first served, respecting each car's seat
 * count. Returns a new people array with `carId` filled in where a seat was
 * found. Anyone who does not fit keeps `carId: null` and shows up in
 * `planTransport().unassigned`.
 */
export function autoAssignSeats(people: Person[]): Person[] {
	const drivers = people.filter((p) => p.transport === 'car');
	const capacity = new Map<string, number>();
	for (const driver of drivers) {
		const taken = people.filter(
			(p) => p.transport === 'passenger' && p.carId === driver.id,
		).length;
		capacity.set(driver.id, Math.max(0, (Number(driver.seats) || 0) - taken));
	}

	const next = people.map((p) => ({ ...p }));
	for (const person of next) {
		if (person.transport !== 'passenger') continue;
		if (person.carId && drivers.some((d) => d.id === person.carId)) continue;
		const car = drivers.find((d) => (capacity.get(d.id) ?? 0) > 0);
		if (!car) {
			person.carId = null;
			continue;
		}
		person.carId = car.id;
		capacity.set(car.id, (capacity.get(car.id) ?? 0) - 1);
	}
	return next;
}

/* ------------------------------------------------------------------ dates -- */

export interface Countdown {
	past: boolean;
	days: number;
	hours: number;
	minutes: number;
	seconds: number;
	/** Human sentence: "Today", "Tomorrow", "in 12 days", "3 days ago". */
	label: string;
}

export function countdown(targetIso: string, now: number = Date.now()): Countdown {
	const target = new Date(targetIso).getTime();
	const diff = target - now;
	const past = diff < 0;
	const abs = Math.abs(diff);

	const days = Math.floor(abs / 864e5);
	const hours = Math.floor((abs % 864e5) / 36e5);
	const minutes = Math.floor((abs % 36e5) / 6e4);
	const seconds = Math.floor((abs % 6e4) / 1000);

	let label: string;
	if (past) {
		if (days === 0) label = 'Earlier today';
		else if (days === 1) label = 'Yesterday';
		else label = `${days} days ago`;
	} else {
		const startOfTarget = new Date(target).setHours(0, 0, 0, 0);
		const startOfNow = new Date(now).setHours(0, 0, 0, 0);
		const calendarDays = Math.round((startOfTarget - startOfNow) / 864e5);
		if (calendarDays === 0) label = 'Today';
		else if (calendarDays === 1) label = 'Tomorrow';
		else label = `in ${calendarDays} days`;
	}

	return { past, days, hours, minutes, seconds, label };
}

export function formatDateTime(iso: string | undefined, opts: Intl.DateTimeFormatOptions = {}): string {
	if (!iso) return '';
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return '';
	return new Intl.DateTimeFormat(undefined, {
		weekday: 'short',
		day: 'numeric',
		month: 'short',
		...opts,
	}).format(date);
}

export function formatTimeOfDay(iso: string | undefined): string {
	if (!iso) return '';
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return '';
	return new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(date);
}

/** ISO timestamp -> value for <input type="datetime-local"> in local time. */
export function toDateTimeLocal(iso: string | undefined): string {
	if (!iso) return '';
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return '';
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
		date.getHours(),
	)}:${pad(date.getMinutes())}`;
}

/** <input type="datetime-local"> value -> ISO timestamp, or undefined if empty. */
export function fromDateTimeLocal(value: string): string | undefined {
	if (!value) return undefined;
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return undefined;
	return date.toISOString();
}
