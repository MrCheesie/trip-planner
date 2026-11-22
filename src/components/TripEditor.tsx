import { useEffect, useState } from 'preact/hooks';
import { absoluteUrl, copyText } from '../lib/clipboard';
import { rememberTrip } from '../lib/store';
import type { TripDoc } from '../lib/types';
import { FlowTab } from './FlowTab';
import { MoneyTab } from './MoneyTab';
import { PeopleTab } from './PeopleTab';
import { PersonPicker } from './PersonPicker';
import { PollsTab } from './PollsTab';
import { TripHero } from './TripHero';
import { TripTab } from './TripTab';
import { useCurrentPerson } from './useCurrentPerson';
import { useTrip, type SaveState } from './useTrip';
import { Notice } from './ui';

type TabId = 'trip' | 'people' | 'flow' | 'polls' | 'money';

interface Props {
	tripId: string;
	/** True when the server can persist trips to Supabase. */
	sync: boolean;
	initialDoc?: TripDoc | null;
}

export default function TripEditor({ tripId, sync, initialDoc }: Props) {
	const { doc, update, loadState, saveState, error, store } = useTrip(tripId, { sync }, {
		initialDoc,
	});
	const [tab, setTab] = useState<TabId>('trip');
	const [copied, setCopied] = useState<string | null>(null);
	const { personId, choose } = useCurrentPerson(tripId, doc);

	useEffect(() => {
		rememberTrip(tripId);
	}, [tripId]);

	const share = async (path: string) => {
		const ok = await copyText(absoluteUrl(path));
		setCopied(ok ? path : null);
		window.setTimeout(() => setCopied(null), 2400);
	};

	if (loadState === 'loading') {
		return (
			<div class="stack" style={{ paddingTop: '40px' }}>
				<div class="card">
					<p class="muted">Loading this trip…</p>
				</div>
			</div>
		);
	}

	if (loadState === 'missing') {
		return (
			<div class="stack" style={{ paddingTop: '40px' }}>
				<div class="card">
					<h1 class="card__title" style={{ fontSize: '1.4rem' }}>
						This trip does not exist
					</h1>
					<p class="section-note" style={{ marginTop: '8px' }}>
						The link might be mistyped, or the trip was removed. Nothing is lost —
						just start a new one.
					</p>
					<a class="btn btn--primary" href="/#new" style={{ marginTop: '16px' }}>
						Start a new trip
					</a>
				</div>
			</div>
		);
	}

	if (loadState === 'error' || !doc) {
		return (
			<div class="stack" style={{ paddingTop: '40px' }}>
				<Notice tone="error">
					<div>
						<strong>Could not load this trip.</strong>
						<p style={{ marginTop: '4px' }}>{error}</p>
					</div>
				</Notice>
				<a class="btn" href="/">
					← Back to all trips
				</a>
			</div>
		);
	}

	const tabs: Array<{ id: TabId; label: string; count?: number }> = [
		{ id: 'trip', label: 'Trip' },
		{ id: 'people', label: 'People', count: doc.people.length },
		{ id: 'flow', label: 'Flow', count: doc.steps.length },
		{ id: 'polls', label: 'Polls', count: doc.polls.length },
		{ id: 'money', label: 'Money' },
	];

	return (
		<div class="stack" style={{ gap: '18px', paddingBottom: '48px' }}>
			<div class="row-wrap" style={{ paddingTop: '18px' }}>
				<a class="btn btn--sm btn--ghost" href="/">
					← All trips
				</a>
				<span class="spacer" />
				<SaveBadge state={saveState} />
				<button type="button" class="btn btn--sm" onClick={() => share(`/${tripId}/view`)}>
					{copied === `/${tripId}/view` ? 'Link copied ✓' : 'Copy view link'}
				</button>
				<a class="btn btn--sm btn--ink" href={`/${tripId}/view`}>
					Open view page
				</a>
			</div>

			{store.mode === 'local' ? (
				<Notice>
					<span aria-hidden="true">💾</span>
					<span>
						<strong>Preview mode.</strong> Supabase keys are not configured, so this
						trip is saved in this browser only. Add <code>SUPABASE_URL</code> and{' '}
						<code>SUPABASE_PUBLISHABLE_KEY</code> to <code>.env</code> to sync and
						share.
					</span>
				</Notice>
			) : null}

			{saveState === 'error' && error ? (
				<Notice tone="error">
					<span aria-hidden="true">⚠️</span>
					<span>
						<strong>Not saved.</strong> {error}
					</span>
				</Notice>
			) : null}

			<TripHero doc={doc} />

			<div class="tabs" role="tablist" aria-label="Trip sections">
				{tabs.map((item) => (
					<button
						key={item.id}
						type="button"
						role="tab"
						class="tab"
						aria-selected={tab === item.id}
						onClick={() => setTab(item.id)}
					>
						{item.label}
						{item.count !== undefined && item.count > 0 ? (
							<span class="tab__count">{item.count}</span>
						) : null}
					</button>
				))}
			</div>

			<section>
				{tab === 'trip' ? <TripTab doc={doc} update={update} /> : null}
				{tab === 'people' ? <PeopleTab doc={doc} update={update} /> : null}
				{tab === 'flow' ? <FlowTab doc={doc} update={update} /> : null}
				{tab === 'polls' ? (
					<div class="stack">
						<PersonPicker people={doc.people} personId={personId} onChoose={choose} />
						<PollsTab doc={doc} update={update} personId={personId} />
					</div>
				) : null}
				{tab === 'money' ? <MoneyTab doc={doc} update={update} /> : null}
			</section>

			<div class="row-wrap" style={{ paddingTop: '8px' }}>
				<button
					type="button"
					class="btn btn--sm btn--ghost"
					onClick={() => share(`/${tripId}/edit`)}
				>
					{copied === `/${tripId}/edit` ? 'Edit link copied ✓' : 'Copy edit link'}
				</button>
				<span class="item__meta">
					Anyone with the edit link can change this trip. Share the view link instead.
				</span>
			</div>
		</div>
	);
}

function SaveBadge({ state }: { state: SaveState }) {
	const map: Record<SaveState, { dot: string; text: string }> = {
		idle: { dot: 'dot', text: 'Ready' },
		saving: { dot: 'dot dot--busy', text: 'Saving…' },
		saved: { dot: 'dot dot--ok', text: 'Saved' },
		error: { dot: 'dot dot--err', text: 'Save failed' },
	};
	const { dot, text } = map[state];
	return (
		<span class="save-state" aria-live="polite">
			<span class={dot} aria-hidden="true" />
			{text}
		</span>
	);
}
