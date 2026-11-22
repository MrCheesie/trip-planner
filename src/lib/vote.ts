import type { TripDoc } from './types';

/**
 * Apply one vote, mutating the draft document in place.
 *
 * Single-choice polls behave like radio buttons (clicking your current answer
 * takes it back). Multi-choice polls toggle each option independently.
 */
export function applyVote(
	doc: TripDoc,
	pollId: string,
	optionId: string,
	personId: string,
): void {
	const poll = doc.polls.find((p) => p.id === pollId);
	if (!poll || poll.closed) return;
	if (!poll.options.some((o) => o.id === optionId)) return;

	const existing = poll.votes.find((v) => v.optionId === optionId && v.personId === personId);

	if (existing) {
		poll.votes = poll.votes.filter(
			(v) => !(v.optionId === optionId && v.personId === personId),
		);
		return;
	}

	if (poll.kind === 'single') {
		// Drop whatever this person had picked before.
		poll.votes = poll.votes.filter((v) => v.personId !== personId);
	}

	poll.votes.push({ optionId, personId });
}
