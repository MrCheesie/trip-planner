import { formatMoney, summariseMoney } from '../lib/compute';
import { newLocalId } from '../lib/id';
import type { TripDoc } from '../lib/types';
import { AmountInput, Avatar, Empty } from './ui';
import type { Update } from './PeopleTab';

export function MoneyTab({ doc, update }: { doc: TripDoc; update: Update }) {
	const money = summariseMoney(doc);

	return (
		<div class="stack">
			<div class="card">
				<div class="card__head">
					<div>
						<h2 class="card__title">The money</h2>
						<p class="card__hint">
							Everything from the flow, plus shared extras like fuel. Split evenly,
							then settled up.
						</p>
					</div>
				</div>

				<div class="total-bar">
					<span class="tiny" style={{ color: 'inherit' }}>
						Trip total
					</span>
					<b>{formatMoney(money.total, doc.currency)}</b>
					{money.count > 0 ? (
						<span class="muted" style={{ marginLeft: 'auto' }}>
							{formatMoney(money.perPerson, doc.currency)} each · {money.count}{' '}
							{money.count === 1 ? 'person' : 'people'}
						</span>
					) : null}
				</div>

				<p class="section-note" style={{ marginTop: '10px' }}>
					Flow: {formatMoney(money.stepsTotal, doc.currency)} · Extras:{' '}
					{formatMoney(money.extrasTotal, doc.currency)}
				</p>
			</div>

			<div class="card">
				<div class="card__head">
					<div>
						<h2 class="card__title">Shared extras</h2>
						<p class="card__hint">Fuel, parking, tolls — costs with no single stop.</p>
					</div>
				</div>

				{doc.extras.length === 0 ? (
					<p class="section-note">No extras yet.</p>
				) : (
					<div class="stack-sm">
						{doc.extras.map((extra) => (
							<div class="row" key={extra.id} style={{ gap: '8px' }}>
								<input
									class="input"
									value={extra.label}
									placeholder="Fuel"
									aria-label="Extra label"
									onInput={(event) =>
										update((draft) => {
											const target = draft.extras.find((e) => e.id === extra.id);
											if (target) target.label = event.currentTarget.value;
										})
									}
									style={{ flex: 1, minWidth: 0 }}
								/>
								<div style={{ width: '130px', flex: '0 0 auto' }}>
									<AmountInput
										value={extra.amount}
										ariaLabel="Extra amount"
										onChange={(value) =>
											update((draft) => {
												const target = draft.extras.find((e) => e.id === extra.id);
												if (target) target.amount = value;
											})
										}
									/>
								</div>
								<button
									type="button"
									class="btn btn--icon btn--ghost"
									aria-label="Delete extra"
									onClick={() =>
										update((draft) => {
											draft.extras = draft.extras.filter((e) => e.id !== extra.id);
										})
									}
								>
									✕
								</button>
							</div>
						))}
					</div>
				)}

				<button
					type="button"
					class="btn btn--sm btn--ghost"
					style={{ marginTop: '10px' }}
					onClick={() =>
						update((draft) => {
							draft.extras.push({ id: newLocalId('ext'), label: '', amount: 0 });
						})
					}
				>
					+ Add extra
				</button>
			</div>

			<div class="card">
				<div class="card__head">
					<div>
						<h2 class="card__title">Per person</h2>
						<p class="card__hint">
							Enter what each person has already paid. Positive means they are owed
							money back.
						</p>
					</div>
				</div>

				{doc.people.length === 0 ? (
					<Empty title="Add people first">The split needs names to divide between.</Empty>
				) : (
					<>
						<div style={{ overflowX: 'auto' }}>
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
											<td class={row.balance > 0.005 ? 'pos' : row.balance < -0.005 ? 'neg' : ''}>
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
										<div
											class="settle"
											key={`${settlement.from.id}-${settlement.to.id}`}
										>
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
				)}
			</div>
		</div>
	);
}
