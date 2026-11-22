import { useEffect, useRef, useState } from 'preact/hooks';
import { absoluteUrl, copyText } from '../lib/clipboard';
import { formatMoney, planTransport, summariseMoney } from '../lib/compute';
import { describeStoreError, rememberTrip } from '../lib/store';
import type { Poll, TripDoc } from '../lib/types';
import { applyVote } from '../lib/vote';
import { PersonPicker } from './PersonPicker';
import { PollCard } from './PollCard';
import { TripHero } from './TripHero';
import { useCurrentPerson } from './useCurrentPerson';
import { useTrip } from './useTrip';
import { Avatar, Empty, Notice, Pill } from './ui';

interface Props {
	tripId: string;
	/** True when the server can persist trips to Supabase. */
	sync: boolean;
	initialDoc?: TripDoc | null;
}

const clone = (value: TripDoc): TripDoc =>
	typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value));

export default function TripViewer({ tripId, sync, initialDoc }: Props) {
	const { doc, loadState, error, updatedAt, reload, store, setLocal, saveDoc } = useTrip(
		tripId,
		{ sync },
		{ initialDoc },
	);
	const { personId, choose } = useCurrentPerson(tripId, doc);

	const [copied, setCopied] = useState(false);
	const [voteError, setVoteError] = useState<string | null>(null);
	const voting = useRef(false);

	useEffect(() => {
		rememberTrip(tripId);
	}, [tripId]);

	// Poll for other people's votes while the tab is open. Skipped mid-vote so a
	// refresh cannot undo what someone just tapped.
	useEffect(() => {
		const tick = () => {
			if (document.visibilityState === 'visible' && !voting.current) {
				void reload({ silent: true });
			}
		};
		const id = window.setInterval(tick, 20000);
		document.addEventListener('visibilitychange', tick);
		return () => {
			window.clearInterval(id);
			document.removeEventListener('visibilitychange', tick);
		};
	}, [reload]);

	const castVote = async (pollId: string, optionId: string) => {
		if (!personId || !doc) return;

		// 1. Instant feedback.
		const optimistic = clone(doc);
		applyVote(optimistic, pollId, optionId, personId);
		setLocal(optimistic);

		// 2. Re-read the document, add just this vote, and write it back. That way
		//    a vote never overwrites someone else's edit to the trip.
		voting.current = true;
		try {
			const fresh = await store.get(tripId);
			const base = fresh ? fresh.doc : optimistic;
			applyVote(base, pollId, optionId, personId);
			await saveDoc(base);
			setVoteError(null);
		} catch (err) {
			setVoteError(describeStoreError(err));
		} finally {
			voting.current = false;
		}
	};

	const share = async () => {
		const ok = await copyText(absoluteUrl(`/${tripId}/view`));
		setCopied(ok);
		window.setTimeout(() => setCopied(false), 2400);
	};

	if (loadState === 'loading') {
		return (
			<div class="card">
				<p class="muted">Loading this trip…</p>
			</div>
		);
	}

	if (loadState === 'missing') {
		return (
			<div class="card">
				<h1 class="card__title" style={{ fontSize: '1.4rem' }}>
					This trip does not exist
				</h1>
				<p class="section-note" style={{ marginTop: '8px' }}>
					Ask whoever shared the link for a fresh one.
				</p>
				<a class="btn btn--primary" href="/" style={{ marginTop: '16px' }}>
					Go home
				</a>
			</div>
		);
	}

	if (loadState === 'error' || !doc) {
		return (
			<Notice tone="error">
				<div>
					<strong>Could not load this trip.</strong>
					<p style={{ marginTop: '4px' }}>{error}</p>
				</div>
			</Notice>
		);
	}

	const money = summariseMoney(doc);
	const plan = planTransport(doc);
	const openPolls = doc.polls.filter((poll) => !poll.closed);
	const closedPolls = doc.polls.filter((poll) => poll.closed);

	return (
		<div class="stack" style={{ gap: '22px', paddingBottom: '56px' }}>
			<div class="row-wrap" style={{ paddingTop: '18px' }}>
				<Pill tone="mint">View only</Pill>
				<span class="item__meta">Updated {timeAgo(updatedAt)}</span>
				<span class="spacer" />
				<button type="button" class="btn btn--sm" onClick={() => void reload()}>
					Refresh
				</button>
				<button type="button" class="btn btn--sm btn--primary" onClick={share}>
					{copied ? 'Copied ✓' : 'Share'}
				</button>
			</div>

			<TripHero doc={doc} />

			{voteError ? (
				<Notice tone="error">
					<span aria-hidden="true">⚠️</span>
					<span>Vote not saved: {voteError}</span>
				</Notice>
			) : null}

			{/* ---------------------------------------------------------- people -- */}
			<section class="card">
				<div class="card__head">
					<div>
						<h2 class="card__title">Who is coming</h2>
						<p class="card__hint">
							{doc.people.length} {doc.people.length === 1 ? 'person' : 'people'}
							{doc.people.length > 0 ? ' · tap a name to see the split' : ''}
						</p>
					</div>
				</div>

				{doc.people.length === 0 ? (
					<Empty title="Nobody added yet" />
				) : (
					<div class="list">
						{doc.people.map((person) => {
							const car = plan.cars.find((c) => c.driver.id === person.id);
							const riding = plan.cars.find((c) => c.riders.some((r) => r.id === person.id));
							return (
								<div class="item" key={person.id}>
									<Avatar name={person.name} />
									<div class="item__body">
										<div class="item__title">{person.name}</div>
										<div class="item__meta">
											{person.transport === 'car'
												? `${car?.label ?? 'Driving'} · ${car?.riders.length ?? 0}/${
														car?.seats ?? 0
													} seats used`
												: person.transport === 'passenger'
													? riding
														? `Riding with ${riding.driver.name}`
														: 'Needs a seat'
													: person.transport === 'solo'
														? 'Going solo'
														: 'Making their own way'}
										</div>
									</div>
									{person.paid > 0 ? (
										<Pill tone="sun">paid {formatMoney(person.paid, doc.currency)}</Pill>
									) : null}
								</div>
							);
						})}
					</div>
				)}

				{plan.cars.length > 0 ? (
					<div class="stack-sm" style={{ marginTop: '16px' }}>
						{plan.cars.map((car) => (
							<div class={`car${car.overCapacity ? ' car--over' : ''}`} key={car.driver.id}>
								<div class="car__head">
									<Avatar name={car.driver.name} />
									<div style={{ flex: 1, minWidth: 0 }}>
										<div class="item__title">{car.label}</div>
										<div class="item__meta">{car.driver.name} driving</div>
									</div>
									<span class={`car__seats ${car.overCapacity ? 'neg' : ''}`}>
										{car.riders.length}/{car.seats}
									</span>
								</div>
								<div class="car__riders">
									{car.riders.length === 0 ? (
										<span class="item__meta">Empty car</span>
									) : (
										car.riders.map((rider) => (
											<Pill tone="mint" key={rider.id}>
												{rider.name}
											</Pill>
										))
									)}
								</div>
							</div>
						))}

						{plan.unassigned.length > 0 ? (
							<div class="car car--over">
								<div class="car__head">
									<div style={{ flex: 1 }}>
										<div class="item__title">Needs a ride</div>
										<div class="item__meta">Not in anyone's car yet.</div>
									</div>
								</div>
								<div class="car__riders">
									{plan.unassigned.map((person) => (
										<Pill tone="coral" key={person.id}>
											{person.name}
										</Pill>
									))}
								</div>
							</div>
						) : null}
					</div>
				) : null}
			</section>

			{/* ------------------------------------------------------------ flow -- */}
			<section class="card">
				<div class="card__head">
					<div>
						<h2 class="card__title">The plan</h2>
						<p class="card__hint">Stop by stop, with times, places and costs.</p>
					</div>
					<span class="spacer" />
					{doc.steps.length > 0 ? (
						<Pill tone="sun">{formatMoney(money.stepsTotal, doc.currency)}</Pill>
					) : null}
				</div>

				{doc.steps.length === 0 ? (
					<Empty title="No stops yet">The organiser has not filled in the flow.</Empty>
				) : (
					<div class="timeline">
						{doc.steps.map((step) => {
							const here = doc.people.filter((p) => step.attendeeIds.includes(p.id));
							return (
								<div class="timeline__item" key={step.id}>
									<span class="timeline__node" aria-hidden="true" />
									<div class="card card--flat" style={{ padding: '14px' }}>
										<div class="row-wrap" style={{ gap: '8px' }}>
											{step.time ? <span class="step-time">{step.time}</span> : null}
											<div class="item__title" style={{ flex: 1, minWidth: 0 }}>
												{step.title || 'Untitled stop'}
											</div>
											{step.cost > 0 ? (
												<Pill tone="sun">{formatMoney(step.cost, doc.currency)}</Pill>
											) : null}
										</div>

										{step.location ? (
											<div class="item__meta" style={{ marginTop: '6px' }}>
												📍{' '}
												{step.mapsUrl ? (
													<a
														href={step.mapsUrl}
														target="_blank"
														rel="noopener noreferrer"
														style={{ color: 'var(--sky)', fontWeight: 600 }}
													>
														{step.location}
													</a>
												) : (
													step.location
												)}
											</div>
										) : null}

										{step.transport ? (
											<div class="item__meta" style={{ marginTop: '4px' }}>
												🚗 {step.transport}
											</div>
										) : null}

										{step.notes ? (
											<div class="item__meta" style={{ marginTop: '6px' }}>
												{step.notes}
											</div>
										) : null}

										{here.length > 0 ? (
											<div class="row" style={{ marginTop: '10px', gap: '4px', flexWrap: 'wrap' }}>
												{here.map((person) => (
													<span
														key={person.id}
														class="attendee"
														title={person.name}
													>
														{person.name}
													</span>
												))}
											</div>
										) : (
											<div class="item__meta" style={{ marginTop: '8px' }}>
												Nobody assigned to this stop yet.
											</div>
										)}
									</div>
								</div>
							);
						})}
					</div>
				)}
			</section>

			{/* ----------------------------------------------------------- polls -- */}
			<section class="stack">
				<div class="row-wrap" style={{ gap: '10px' }}>
					<h2 class="card__title" style={{ fontSize: '1.25rem' }}>
						Decisions
					</h2>
					<span class="spacer" />
					{openPolls.length > 0 ? (
						<Pill tone="sky">
							{openPolls.length} open {openPolls.length === 1 ? 'poll' : 'polls'}
						</Pill>
					) : null}
				</div>

				{doc.polls.length === 0 ? (
					<div class="card">
						<Empty title="No polls yet">
							The organiser has not asked anything yet.
						</Empty>
					</div>
				) : (
					<div class="stack">
						{openPolls.length > 0 ? (
							<>
								<PersonPicker people={doc.people} personId={personId} onChoose={choose} />
								{!personId && doc.people.length > 0 ? (
									<p class="section-note">
										Pick your name above, then tap an option to vote. Your choice is
										remembered on this device.
									</p>
								) : null}
							</>
						) : null}

						{openPolls.map((poll) => (
							<PollCard
								key={poll.id}
								poll={poll}
								people={doc.people}
								personId={personId}
								onVote={
									personId ? (optionId) => void castVote(poll.id, optionId) : undefined
								}
							/>
						))}

						{closedPolls.length > 0 ? (
							<div class="stack-sm" style={{ marginTop: '8px' }}>
								<span class="tiny">Closed polls</span>
								{closedPolls.map((poll: Poll) => (
									<PollCard
										key={poll.id}
										poll={poll}
										people={doc.people}
										personId={personId}
									/>
								))}
							</div>
						) : null}
					</div>
				)}
			</section>

			{/* ----------------------------------------------------------- money -- */}
			<section class="card">
				<div class="card__head">
					<div>
						<h2 class="card__title">The money</h2>
						<p class="card__hint">
							Even split, then settled up. {money.count}{' '}
							{money.count === 1 ? 'person' : 'people'} ·{' '}
							{formatMoney(money.perPerson, doc.currency)} each.
						</p>
					</div>
				</div>

				<div class="total-bar">
					<span class="tiny" style={{ color: 'inherit' }}>
						Trip total
					</span>
					<b>{formatMoney(money.total, doc.currency)}</b>
					<span class="muted" style={{ marginLeft: 'auto' }}>
						Flow {formatMoney(money.stepsTotal, doc.currency)} · Extras{' '}
						{formatMoney(money.extrasTotal, doc.currency)}
					</span>
				</div>

				{doc.extras.length > 0 ? (
					<div class="row-wrap" style={{ marginTop: '12px', gap: '6px' }}>
						{doc.extras.map((extra) => (
							<Pill key={extra.id}>
								{extra.label || 'Extra'} · {formatMoney(extra.amount, doc.currency)}
							</Pill>
						))}
					</div>
				) : null}

				{doc.people.length > 0 ? (
					<>
						<div style={{ overflowX: 'auto', marginTop: '16px' }}>
							<table class="money-table">
								<thead>
									<tr>
										<th>Person</th>
										<th>Paid</th>
										<th>Share</th>
										<th>Balance</th>
									</tr>
								</thead>
								<tbody>
									{money.rows.map((row) => (
										<tr key={row.person.id}>
											<td>
												<div class="row" style={{ gap: '8px' }}>
													<Avatar name={row.person.name} size={26} />
													<span>{row.person.name}</span>
												</div>
											</td>
											<td>{formatMoney(row.paid, doc.currency)}</td>
											<td>{formatMoney(row.share, doc.currency)}</td>
											<td
												class={
													row.balance > 0.005 ? 'pos' : row.balance < -0.005 ? 'neg' : ''
												}
											>
												{row.balance > 0.005 ? '+' : ''}
												{formatMoney(row.balance, doc.currency)}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>

						<div style={{ marginTop: '18px' }}>
							<h3 class="tiny" style={{ marginBottom: '8px' }}>
								Settle up
							</h3>
							{money.settlements.length === 0 ? (
								<p class="section-note">All square. Nobody owes anybody.</p>
							) : (
								<div class="stack-sm">
									{money.settlements.map((settlement) => (
										<div class="settle" key={`${settlement.from.id}-${settlement.to.id}`}>
											<Avatar name={settlement.from.name} size={24} />
											<strong>{settlement.from.name}</strong>
											<span aria-hidden="true">→</span>
											<Avatar name={settlement.to.name} size={24} />
											<strong>{settlement.to.name}</strong>
											<span class="spacer" />
											<span class="pill pill--mint">
												{formatMoney(settlement.amount, doc.currency)}
											</span>
										</div>
									))}
								</div>
							)}
						</div>
					</>
				) : null}
			</section>
		</div>
	);
}

function timeAgo(iso: string | null): string {
	if (!iso) return 'just now';
	const diff = Date.now() - new Date(iso).getTime();
	if (!Number.isFinite(diff) || diff < 0) return 'just now';
	const minutes = Math.round(diff / 60000);
	if (minutes < 1) return 'just now';
	if (minutes < 60) return `${minutes} min ago`;
	const hours = Math.round(minutes / 60);
	if (hours < 24) return `${hours} h ago`;
	return `${Math.round(hours / 24)} d ago`;
}
