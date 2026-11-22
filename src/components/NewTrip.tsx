import { useEffect, useMemo, useState } from 'preact/hooks';
import { fromDateTimeLocal, toDateTimeLocal } from '../lib/compute';
import { createTripStore, describeStoreError, rememberTrip } from '../lib/store';
import { emptyDoc } from '../lib/types';
import { Field, Notice } from './ui';

/** Next Saturday at 09:00, which is when most one-day outings start. */
function defaultStart(): string {
	const date = new Date();
	const day = date.getDay();
	const daysUntilSaturday = (6 - day + 7) % 7 || 7;
	date.setDate(date.getDate() + daysUntilSaturday);
	date.setHours(9, 0, 0, 0);
	return toDateTimeLocal(date.toISOString());
}

const PRESETS: Array<{ label: string; title: string; destination: string; emoji: string }> = [
	{ label: 'Beach day', title: 'Beach day', destination: 'The coast', emoji: '🏖️' },
	{ label: 'Road trip', title: 'Road trip', destination: 'Somewhere far', emoji: '🚗' },
	{ label: 'Dinner out', title: 'Dinner out', destination: 'That place', emoji: '🍽️' },
	{ label: 'Hike', title: 'Morning hike', destination: 'The hills', emoji: '🥾' },
];

export default function NewTrip({ sync }: { sync: boolean }) {
	const store = useMemo(() => createTripStore({ sync }), [sync]);

	const [title, setTitle] = useState('');
	const [destination, setDestination] = useState('');
	// Filled in after mount so the server and client render the same markup.
	const [when, setWhen] = useState('');
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		setWhen((current) => current || defaultStart());
	}, []);

	const create = async (event?: Event) => {
		event?.preventDefault();
		if (busy) return;
		setBusy(true);
		setError(null);

		try {
			const startsAt = fromDateTimeLocal(when) ?? new Date().toISOString();
			const doc = emptyDoc({
				title: title.trim() || 'Untitled trip',
				destination: destination.trim(),
				startsAt,
			});
			const record = await store.create(doc);
			rememberTrip(record.id);
			window.location.href = `/${record.id}/edit`;
		} catch (err) {
			setError(describeStoreError(err));
			setBusy(false);
		}
	};

	return (
		<form class="card" onSubmit={create} id="new">
			<div class="card__head">
				<div>
					<h2 class="card__title">Plan something</h2>
					<p class="card__hint">
						Name it, pick a day, and you get a link to share. No sign-up.
					</p>
				</div>
			</div>

			<div class="row-wrap" style={{ marginBottom: '16px' }}>
				{PRESETS.map((preset) => (
					<button
						type="button"
						key={preset.label}
						class="btn btn--sm"
						onClick={() => {
							setTitle(preset.title);
							setDestination(preset.destination);
						}}
					>
						<span aria-hidden="true">{preset.emoji}</span> {preset.label}
					</button>
				))}
			</div>

			<div class="stack-sm">
				<Field label="What is it?">
					<input
						class="input"
						value={title}
						placeholder="Saturday beach run"
						onInput={(event) => setTitle(event.currentTarget.value)}
					/>
				</Field>

				<div class="grid-2">
					<Field label="Where">
						<input
							class="input"
							value={destination}
							placeholder="Marina Beach"
							onInput={(event) => setDestination(event.currentTarget.value)}
						/>
					</Field>

					<Field label="When">
						<input
							class="input"
							type="datetime-local"
							value={when}
							onInput={(event) => setWhen(event.currentTarget.value)}
						/>
					</Field>
				</div>
			</div>

			{error ? (
				<div style={{ marginTop: '14px' }}>
					<Notice tone="error">{error}</Notice>
				</div>
			) : null}

			<button
				class="btn btn--primary btn--block"
				type="submit"
				disabled={busy}
				style={{ marginTop: '18px' }}
			>
				{busy ? 'Creating…' : 'Create trip →'}
			</button>

			<p class="section-note" style={{ marginTop: '10px', textAlign: 'center' }}>
				{store.mode === 'local'
					? 'Preview mode: trips are saved in this browser only.'
					: 'Trips sync to Supabase and work on any device.'}
			</p>
		</form>
	);
}
