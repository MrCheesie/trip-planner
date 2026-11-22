import { useState } from 'preact/hooks';
import { newLocalId } from '../lib/id';
import type { Poll, TripDoc } from '../lib/types';
import { applyVote } from '../lib/vote';
import { Empty, Pill } from './ui';
import type { Update } from './PeopleTab';

export function PollsTab({
	doc,
	update,
	personId,
}: {
	doc: TripDoc;
	update: Update;
	personId: string | null;
}) {
	const [question, setQuestion] = useState('');

	const addPoll = (options: string[] = ['', '']) => {
		const text = question.trim();
		if (!text) return;
		update((draft) => {
			draft.polls.push({
				id: newLocalId('pol'),
				question: text,
				kind: 'single',
				options: options.map((label) => ({ id: newLocalId('opt'), label })),
				votes: [],
			});
		});
		setQuestion('');
	};

	const patchPoll = (id: string, change: Partial<Poll>) =>
		update((draft) => {
			const poll = draft.polls.find((p) => p.id === id);
			if (poll) Object.assign(poll, change);
		});

	const removePoll = (id: string) =>
		update((draft) => {
			draft.polls = draft.polls.filter((p) => p.id !== id);
		});

	const vote = (pollId: string, optionId: string) => {
		if (!personId) return;
		update((draft) => applyVote(draft, pollId, optionId, personId));
	};

	return (
		<div class="stack">
			<div class="card">
				<div class="card__head">
					<div>
						<h2 class="card__title">Decisions</h2>
						<p class="card__hint">
							Where to eat, which route, what time. Everyone can vote from the
							view link.
						</p>
					</div>
				</div>

				<div class="row" style={{ gap: '8px' }}>
					<input
						class="input"
						placeholder="Ask the group something…"
						value={question}
						aria-label="Poll question"
						onInput={(event) => setQuestion(event.currentTarget.value)}
						onKeyDown={(event) => {
							if (event.key === 'Enter') {
								event.preventDefault();
								addPoll();
							}
						}}
					/>
					<button
						type="button"
						class="btn btn--primary"
						disabled={!question.trim()}
						onClick={() => addPoll()}
					>
						Add poll
					</button>
				</div>

				<div class="row-wrap" style={{ marginTop: '10px' }}>
					<button
						type="button"
						class="btn btn--sm"
						disabled={!question.trim()}
						onClick={() => addPoll(['Yes', 'No'])}
					>
						Quick yes / no
					</button>
					{!personId && doc.people.length > 0 ? (
						<span class="section-note">
							Pick who you are above the polls to cast a vote.
						</span>
					) : null}
				</div>
			</div>

			{doc.polls.length === 0 ? (
				<Empty title="No polls yet">Add a question and let the group decide.</Empty>
			) : (
				doc.polls.map((poll) => {
					const totalVotes = poll.votes.length;
					return (
						<article class="card" key={poll.id}>
							<div class="row" style={{ gap: '8px', marginBottom: '12px' }}>
								<input
									class="input"
									value={poll.question}
									aria-label="Poll question"
									onInput={(event) => patchPoll(poll.id, { question: event.currentTarget.value })}
									style={{ flex: 1, minWidth: 0, fontWeight: 700 }}
								/>
								<button
									type="button"
									class="btn btn--icon btn--ghost"
									aria-label="Delete poll"
									onClick={() => removePoll(poll.id)}
								>
									✕
								</button>
							</div>

							<div class="row-wrap" style={{ gap: '8px', marginBottom: '12px' }}>
								<select
									class="select"
									style={{ width: 'auto', minHeight: '36px', fontSize: '0.85rem' }}
									value={poll.kind}
									aria-label="Poll type"
									onChange={(event) =>
										patchPoll(poll.id, { kind: event.currentTarget.value as Poll['kind'] })
									}
								>
									<option value="single">Pick one</option>
									<option value="multi">Pick any</option>
								</select>
								<button
									type="button"
									class="btn btn--sm"
									onClick={() => patchPoll(poll.id, { closed: !poll.closed })}
								>
									{poll.closed ? 'Reopen' : 'Close voting'}
								</button>
								<span class="spacer" />
								<Pill tone="sky">
									{totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
								</Pill>
							</div>

							<div class="stack-sm">
								{poll.options.map((option) => {
									const count = poll.votes.filter((v) => v.optionId === option.id).length;
									const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
									const mine = Boolean(
										personId &&
											poll.votes.some(
												(v) => v.optionId === option.id && v.personId === personId,
											),
									);

									return (
										<div class="option" key={option.id} style={{ cursor: 'default' }}>
											<span class="option__fill" style={{ width: `${pct}%` }} aria-hidden="true" />
											<span class="option__row">
												<button
													type="button"
													class="btn btn--icon btn--sm"
													aria-label={mine ? 'Remove my vote' : 'Vote for this option'}
													aria-pressed={mine}
													disabled={!personId || poll.closed}
													onClick={() => vote(poll.id, option.id)}
													style={{
														background: mine ? 'var(--sky)' : 'var(--surface)',
														color: mine ? '#fff' : 'var(--ink-3)',
														minHeight: '30px',
														width: '30px',
													}}
												>
													✓
												</button>
												<input
													class="input"
													value={option.label}
													aria-label="Option label"
													placeholder="Option"
													onInput={(event) =>
														update((draft) => {
															const target = draft.polls
																.find((p) => p.id === poll.id)
																?.options.find((o) => o.id === option.id);
															if (target) target.label = event.currentTarget.value;
														})
													}
													style={{
														flex: 1,
														minWidth: 0,
														border: 'none',
														background: 'transparent',
														fontWeight: 650,
														paddingInline: 4,
													}}
												/>
												<span class="option__votes">
													{count} · {pct}%
												</span>
												<button
													type="button"
													class="btn btn--icon btn--ghost btn--sm"
													aria-label="Delete option"
													onClick={() =>
														update((draft) => {
															const target = draft.polls.find((p) => p.id === poll.id);
															if (!target) return;
															target.options = target.options.filter((o) => o.id !== option.id);
															target.votes = target.votes.filter((v) => v.optionId !== option.id);
														})
													}
												>
													✕
												</button>
											</span>
										</div>
									);
								})}
							</div>

							<button
								type="button"
								class="btn btn--sm btn--ghost"
								style={{ marginTop: '8px' }}
								onClick={() =>
									update((draft) => {
										const target = draft.polls.find((p) => p.id === poll.id);
										if (target) {
											target.options.push({ id: newLocalId('opt'), label: '' });
										}
									})
								}
							>
								+ Option
							</button>
						</article>
					);
				})
			)}
		</div>
	);
}
