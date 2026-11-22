import type { Person, Poll } from '../lib/types';
import { Avatar, Pill } from './ui';

export function voteCount(poll: Poll, optionId: string): number {
	return poll.votes.filter((v) => v.optionId === optionId).length;
}

export function hasVoted(poll: Poll, optionId: string, personId: string | null): boolean {
	if (!personId) return false;
	return poll.votes.some((v) => v.optionId === optionId && v.personId === personId);
}

/**
 * One poll, with results drawn as filled bars.
 *
 * `onVote` is only passed on pages where voting is allowed — the view page
 * allows it, and so does the editor. When it is missing the poll is purely
 * read-only.
 */
export function PollCard({
	poll,
	people,
	personId,
	onVote,
}: {
	poll: Poll;
	people: Person[];
	personId: string | null;
	onVote?: (optionId: string) => void;
}) {
	const byId = new Map(people.map((p) => [p.id, p]));
	const totalVotes = poll.votes.length;
	const votable = Boolean(onVote) && !poll.closed;

	const votersFor = (optionId: string) =>
		poll.votes
			.filter((v) => v.optionId === optionId)
			.map((v) => byId.get(v.personId))
			.filter((p): p is Person => Boolean(p));

	return (
		<article class="poll">
			<div class="row-wrap" style={{ justifyContent: 'space-between', gap: '10px' }}>
				<h3 class="poll__q">{poll.question}</h3>
				<div class="row-wrap" style={{ gap: '6px' }}>
					<Pill tone={poll.kind === 'multi' ? 'lilac' : 'sky'}>
						{poll.kind === 'multi' ? 'Pick any' : 'Pick one'}
					</Pill>
					{poll.closed ? <Pill tone="plain">Closed</Pill> : null}
				</div>
			</div>

			<div style={{ marginTop: '12px' }}>
				{poll.options.map((option) => {
					const count = voteCount(poll, option.id);
					const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
					const mine = hasVoted(poll, option.id, personId);
					const voters = votersFor(option.id);

					return (
						<button
							type="button"
							key={option.id}
							class={`option${mine ? ' option--mine' : ''}`}
							disabled={!votable}
							aria-pressed={mine}
							onClick={() => onVote?.(option.id)}
							title={voters.map((v) => v.name).join(', ') || 'No votes yet'}
						>
							<span class="option__fill" style={{ width: `${pct}%` }} aria-hidden="true" />
							<span class="option__row">
								{mine ? (
									<span class="option__check" aria-hidden="true">
										✓
									</span>
								) : null}
								<span class="option__label">{option.label || 'Untitled option'}</span>
								<span class="option__votes">
									{count} {count === 1 ? 'vote' : 'votes'}
								</span>
							</span>
						</button>
					);
				})}
			</div>

			{totalVotes > 0 ? (
				<div class="row-wrap" style={{ marginTop: '12px', gap: '6px' }}>
					<span class="tiny">Voted</span>
					{[...new Set(poll.votes.map((v) => v.personId))]
						.map((id) => byId.get(id))
						.filter((p): p is Person => Boolean(p))
						.map((person) => (
							<Avatar key={person.id} name={person.name} size={22} />
						))}
				</div>
			) : (
				<p class="section-note" style={{ marginTop: '10px' }}>
					No votes yet.
				</p>
			)}
		</article>
	);
}
