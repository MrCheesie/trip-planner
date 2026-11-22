import type { ComponentChildren } from 'preact';
import { formatMoney, summariseMoney } from '../lib/compute';
import type { TripDoc } from '../lib/types';
import { Countdown } from './Countdown';
import { Pill } from './ui';

/** Title, key facts and the countdown. Shared by the edit and view pages. */
export function TripHero({ doc, children }: { doc: TripDoc; children?: ComponentChildren }) {
	const money = summariseMoney(doc);

	return (
		<section class="stack" style={{ gap: '18px' }}>
			<div>
				<div class="row-wrap" style={{ gap: '8px' }}>
					{doc.destination ? <Pill tone="coral">📍 {doc.destination}</Pill> : null}
					<Pill tone="sky">
						{doc.people.length} {doc.people.length === 1 ? 'person' : 'people'}
					</Pill>
					{money.total > 0 ? (
						<Pill tone="sun">{formatMoney(money.total, doc.currency)} total</Pill>
					) : null}
					{doc.people.length > 0 ? (
						<Pill tone="mint">{formatMoney(money.perPerson, doc.currency)} each</Pill>
					) : null}
				</div>

				<h1 style={{ fontSize: 'clamp(1.9rem, 6vw, 3rem)', marginTop: '14px' }}>
					{doc.title}
				</h1>

				{doc.notes ? (
					<p class="muted" style={{ marginTop: '8px', maxWidth: '60ch' }}>
						{doc.notes}
					</p>
				) : null}
			</div>

			{children ? <div class="row-wrap">{children}</div> : null}

			<Countdown target={doc.startsAt} />
		</section>
	);
}
