import type { Person } from '../lib/types';
import { Avatar } from './ui';

/**
 * "Who are you?" — needed so a vote can be attributed to a person without any
 * kind of login.
 */
export function PersonPicker({
	people,
	personId,
	onChoose,
	label = 'Voting as',
}: {
	people: Person[];
	personId: string | null;
	onChoose: (id: string | null) => void;
	label?: string;
}) {
	const me = people.find((p) => p.id === personId) ?? null;

	return (
		<div class="card card--flat" style={{ padding: '12px 14px' }}>
			<div class="row-wrap" style={{ gap: '10px' }}>
				<span class="tiny">{label}</span>
				{me ? <Avatar name={me.name} size={26} /> : null}
				<select
					class="select"
					style={{ width: 'auto', flex: '1 1 160px', minHeight: '38px', fontSize: '0.9rem' }}
					value={personId ?? ''}
					aria-label="Choose your name"
					onChange={(event) => onChoose(event.currentTarget.value || null)}
				>
					<option value="">Choose your name…</option>
					{people.map((person) => (
						<option key={person.id} value={person.id}>
							{person.name}
						</option>
					))}
				</select>
			</div>
			{people.length === 0 ? (
				<p class="section-note" style={{ marginTop: '8px' }}>
					No names on this trip yet — ask the organiser to add you.
				</p>
			) : null}
		</div>
	);
}
