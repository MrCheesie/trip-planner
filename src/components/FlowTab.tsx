import { formatMoney } from '../lib/compute';
import { newLocalId } from '../lib/id';
import type { Step, TripDoc } from '../lib/types';
import { AmountInput, Avatar, Empty, Field, Pill } from './ui';
import type { Update } from './PeopleTab';

export function FlowTab({ doc, update }: { doc: TripDoc; update: Update }) {
	const total = doc.steps.reduce((sum, s) => sum + (Number(s.cost) || 0), 0);

	const addStep = () =>
		update((draft) => {
			draft.steps.push({
				id: newLocalId('stp'),
				title: '',
				time: '',
				location: '',
				mapsUrl: '',
				transport: '',
				cost: 0,
				notes: '',
				// Everyone currently on the trip is assumed to be on the first step.
				attendeeIds: draft.people.map((p) => p.id),
			});
		});

	const patch = (id: string, change: Partial<Step>) =>
		update((draft) => {
			const step = draft.steps.find((s) => s.id === id);
			if (step) Object.assign(step, change);
		});

	const remove = (id: string) =>
		update((draft) => {
			draft.steps = draft.steps.filter((s) => s.id !== id);
		});

	const move = (index: number, direction: -1 | 1) =>
		update((draft) => {
			const target = index + direction;
			if (target < 0 || target >= draft.steps.length) return;
			const [step] = draft.steps.splice(index, 1);
			draft.steps.splice(target, 0, step);
		});

	const toggleAttendee = (stepId: string, personId: string) =>
		update((draft) => {
			const step = draft.steps.find((s) => s.id === stepId);
			if (!step) return;
			step.attendeeIds = step.attendeeIds.includes(personId)
				? step.attendeeIds.filter((id) => id !== personId)
				: [...step.attendeeIds, personId];
		});

	return (
		<div class="stack">
			<div class="card">
				<div class="card__head">
					<div>
						<h2 class="card__title">How the day flows</h2>
						<p class="card__hint">
							Each stop gets a time, a place, a cost and the people who are there.
							Perfect for pasting into the group chat.
						</p>
					</div>
					<span class="spacer" />
					{total > 0 ? <Pill tone="sun">{formatMoney(total, doc.currency)}</Pill> : null}
				</div>

				{doc.steps.length === 0 ? (
					<Empty title="No stops yet">
						Add the first stop — meeting point, breakfast, the drive, whatever comes
						first.
					</Empty>
				) : (
					<div class="timeline">
						{doc.steps.map((step, index) => {
							const here = doc.people.filter((p) => step.attendeeIds.includes(p.id));
							return (
								<div class="timeline__item" key={step.id}>
									<span class="timeline__node" aria-hidden="true" />
									<div class="card card--flat" style={{ padding: '14px' }}>
										<div class="row" style={{ marginBottom: '10px' }}>
											<input
												class="input"
												placeholder="Stop name — e.g. Breakfast at Nadi's"
												value={step.title}
												aria-label="Stop name"
												onInput={(event) => patch(step.id, { title: event.currentTarget.value })}
												style={{ flex: 1, minWidth: 0 }}
											/>
											<button
												type="button"
												class="btn btn--icon btn--ghost"
												aria-label="Move up"
												disabled={index === 0}
												onClick={() => move(index, -1)}
											>
												↑
											</button>
											<button
												type="button"
												class="btn btn--icon btn--ghost"
												aria-label="Move down"
												disabled={index === doc.steps.length - 1}
												onClick={() => move(index, 1)}
											>
												↓
											</button>
											<button
												type="button"
												class="btn btn--icon btn--ghost"
												aria-label="Delete stop"
												onClick={() => remove(step.id)}
											>
												✕
											</button>
										</div>

										<div class="grid-2">
											<Field label="Time">
												<input
													class="input"
													placeholder="09:30"
													value={step.time ?? ''}
													onInput={(event) => patch(step.id, { time: event.currentTarget.value })}
												/>
											</Field>
											<Field label="Transport">
												<input
													class="input"
													placeholder="Car 1, walk, metro…"
													value={step.transport ?? ''}
													onInput={(event) =>
														patch(step.id, { transport: event.currentTarget.value })
													}
												/>
											</Field>
											<Field label="Location">
												<input
													class="input"
													placeholder="Place name"
													value={step.location ?? ''}
													onInput={(event) =>
														patch(step.id, { location: event.currentTarget.value })
													}
												/>
											</Field>
											<Field label="Maps link" hint="Paste any Google Maps URL.">
												<input
													class="input"
													placeholder="https://maps.app.goo.gl/…"
													value={step.mapsUrl ?? ''}
													onInput={(event) =>
														patch(step.id, { mapsUrl: event.currentTarget.value })
													}
												/>
											</Field>
											<Field label={`Cost (${doc.currency})`}>
												<AmountInput
													value={step.cost}
													onChange={(value) => patch(step.id, { cost: value })}
													ariaLabel="Cost of this stop"
												/>
											</Field>
											<Field label="Notes">
												<input
													class="input"
													placeholder="Bring cash, book ahead…"
													value={step.notes ?? ''}
													onInput={(event) =>
														patch(step.id, { notes: event.currentTarget.value })
													}
												/>
											</Field>
										</div>

										<div style={{ marginTop: '12px' }}>
											<div class="row-wrap" style={{ justifyContent: 'space-between' }}>
												<span class="tiny">Who is here</span>
												<div class="row-wrap" style={{ gap: '4px' }}>
													<button
														type="button"
														class="btn btn--sm btn--ghost"
														onClick={() =>
															patch(step.id, { attendeeIds: doc.people.map((p) => p.id) })
														}
													>
														Everyone
													</button>
													<button
														type="button"
														class="btn btn--sm btn--ghost"
														onClick={() => patch(step.id, { attendeeIds: [] })}
													>
														Clear
													</button>
												</div>
											</div>

											{doc.people.length === 0 ? (
												<p class="section-note">Add people first to say who is here.</p>
											) : (
												<div class="row-wrap" style={{ marginTop: '8px', gap: '6px' }}>
													{doc.people.map((person) => {
														const on = step.attendeeIds.includes(person.id);
														return (
															<button
																type="button"
																key={person.id}
																class={`attendee${on ? '' : ' attendee--off'}`}
																aria-pressed={on}
																onClick={() => toggleAttendee(step.id, person.id)}
																style={{
																	cursor: 'pointer',
																	font: 'inherit',
																	fontSize: '0.74rem',
																	fontWeight: 700,
																}}
															>
																{person.name}
															</button>
														);
													})}
												</div>
											)}
										</div>

										{here.length > 0 ? (
											<div class="row" style={{ marginTop: '12px', gap: '4px' }}>
												{here.slice(0, 8).map((person) => (
													<Avatar key={person.id} name={person.name} size={24} />
												))}
												{here.length > 8 ? (
													<span class="item__meta">+{here.length - 8}</span>
												) : null}
											</div>
										) : null}
									</div>
								</div>
							);
						})}
					</div>
				)}

				<button
					type="button"
					class="btn btn--block"
					onClick={addStep}
					style={{ marginTop: '16px' }}
				>
					+ Add a stop
				</button>
			</div>
		</div>
	);
}
