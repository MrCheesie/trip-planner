import { fromDateTimeLocal, toDateTimeLocal } from '../lib/compute';
import type { TripDoc } from '../lib/types';
import { Field } from './ui';
import type { Update } from './PeopleTab';

const COMMON_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SAR', 'PKR', 'CAD', 'AUD', 'JPY'];

export function TripTab({ doc, update }: { doc: TripDoc; update: Update }) {
	const patch = (change: Partial<TripDoc>) =>
		update((draft) => {
			Object.assign(draft, change);
		});

	return (
		<div class="stack">
			<div class="card">
				<div class="card__head">
					<div>
						<h2 class="card__title">The basics</h2>
						<p class="card__hint">What it is, where it is, and when it starts.</p>
					</div>
				</div>

				<div class="stack-sm">
					<Field label="Trip name">
						<input
							class="input"
							value={doc.title}
							placeholder="Beach day"
							onInput={(event) => patch({ title: event.currentTarget.value })}
						/>
					</Field>

					<Field label="Destination" hint="Shown as a pin next to the title.">
						<input
							class="input"
							value={doc.destination ?? ''}
							placeholder="Marina Beach"
							onInput={(event) => patch({ destination: event.currentTarget.value })}
						/>
					</Field>

					<div class="grid-2">
						<Field label="Starts">
							<input
								class="input"
								type="datetime-local"
								value={toDateTimeLocal(doc.startsAt)}
								onInput={(event) => {
									const iso = fromDateTimeLocal(event.currentTarget.value);
									if (iso) patch({ startsAt: iso });
								}}
							/>
						</Field>

						<Field label="Ends" hint="Optional — most outings are one day.">
							<input
								class="input"
								type="datetime-local"
								value={toDateTimeLocal(doc.endsAt)}
								onInput={(event) => {
									const iso = fromDateTimeLocal(event.currentTarget.value);
									patch({ endsAt: iso });
								}}
							/>
						</Field>
					</div>

					<div class="grid-2">
						<Field label="Currency" hint="Any code your bank app understands.">
							<>
								<input
									class="input"
									value={doc.currency}
									list="currency-options"
									placeholder="INR"
									onInput={(event) => patch({ currency: event.currentTarget.value.toUpperCase() })}
								/>
								<datalist id="currency-options">
									{COMMON_CURRENCIES.map((code) => (
										<option value={code} key={code} />
									))}
								</datalist>
							</>
						</Field>
					</div>

					<Field label="Notes" hint="Anything the group should know up front.">
						<textarea
							class="textarea"
							value={doc.notes ?? ''}
							placeholder="Bring sunscreen. We leave at 9 sharp."
							onInput={(event) => patch({ notes: event.currentTarget.value })}
						/>
					</Field>
				</div>
			</div>

			<div class="card card--flat">
				<h2 class="card__title" style={{ marginBottom: '8px' }}>
					Sharing this trip
				</h2>
				<p class="section-note">
					Send the view link to the group so everyone can see the plan and vote in
					polls. Keep the edit link for yourself — anyone who has it can change
					things.
				</p>
			</div>
		</div>
	);
}
