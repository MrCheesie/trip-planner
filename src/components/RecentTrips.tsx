import { useEffect, useMemo, useState } from 'preact/hooks';
import { formatDateTime, formatTimeOfDay } from '../lib/compute';
import {
	createTripStore,
	forgetTrip,
	readMyTripIds,
	type TripSummary,
} from '../lib/store';
import { Empty, Pill } from './ui';

/**
 * The trips opened on this device. Purely a convenience list — it lives in
 * localStorage, so it never costs a database round trip on the homepage.
 */
export default function RecentTrips({ sync }: { sync: boolean }) {
	const store = useMemo(() => createTripStore({ sync }), [sync]);
	const [trips, setTrips] = useState<TripSummary[] | null>(null);
	const [missing, setMissing] = useState<string[]>([]);

	const load = async () => {
		const ids = readMyTripIds();
		if (ids.length === 0) {
			setTrips([]);
			return;
		}
		try {
			const found = await store.getMany(ids);
			setTrips(found);
			const foundIds = new Set(found.map((t) => t.id));
			setMissing(ids.filter((id) => !foundIds.has(id)));
		} catch {
			setTrips([]);
		}
	};

	useEffect(() => {
		void load();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [store]);

	if (trips === null) {
		return (
			<div class="card">
				<p class="muted">Looking for your trips…</p>
			</div>
		);
	}

	return (
		<div class="card">
			<div class="card__head">
				<div>
					<h2 class="card__title">Your trips on this device</h2>
					<p class="card__hint">
						Links you have opened show up here. Open one anywhere else by pasting its
						link.
					</p>
				</div>
			</div>

			{trips.length === 0 ? (
				<Empty title="Nothing yet">Create a trip above and it will appear here.</Empty>
			) : (
				<div class="list">
					{trips.map((trip) => (
						<div class="item" key={trip.id}>
							<div class="item__body">
								<div class="item__title">
									<a
										href={`/${trip.id}/view`}
										style={{ textDecoration: 'none', color: 'inherit' }}
									>
										{trip.title}
									</a>
								</div>
								<div class="item__meta">
									{formatDateTime(trip.startsAt)} · {formatTimeOfDay(trip.startsAt)}
									{trip.destination ? ` · ${trip.destination}` : ''}
								</div>
							</div>

							{trip.peopleCount > 0 ? (
								<Pill tone="sky">{trip.peopleCount}</Pill>
							) : null}

							<a class="btn btn--sm" href={`/${trip.id}/view`}>
								View
							</a>
							<a class="btn btn--sm btn--ghost" href={`/${trip.id}/edit`}>
								Edit
							</a>
						</div>
					))}
				</div>
			)}

			{missing.length > 0 ? (
				<button
					type="button"
					class="btn btn--sm btn--ghost"
					style={{ marginTop: '12px' }}
					onClick={() => {
						missing.forEach(forgetTrip);
						void load();
					}}
				>
					Clear {missing.length} link{missing.length === 1 ? '' : 's'} that no longer
					work
				</button>
			) : null}
		</div>
	);
}
