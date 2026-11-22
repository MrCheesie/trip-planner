import { useState } from 'preact/hooks';
import { autoAssignSeats, planTransport } from '../lib/compute';
import { newLocalId } from '../lib/id';
import { TRANSPORT_LABELS, type Person, type TransportMode, type TripDoc } from '../lib/types';
import { AmountInput, Avatar, Empty, Field, Pill } from './ui';

export type Update = (mutator: (draft: TripDoc) => void) => void;

const TRANSPORT_ORDER: TransportMode[] = ['car', 'passenger', 'solo', 'own-way'];

export function PeopleTab({ doc, update }: { doc: TripDoc; update: Update }) {
	const [nameInput, setNameInput] = useState('');
	const plan = planTransport(doc);

	const addPeople = () => {
		// "Ana, Ben, Cleo" pasted from a group chat becomes three people.
		const names = nameInput
			.split(/[,\n]/)
			.map((n) => n.trim())
			.filter(Boolean);
		if (names.length === 0) return;

		update((draft) => {
			for (const name of names) {
				draft.people.push({
					id: newLocalId('per'),
					name,
					transport: 'passenger',
					seats: 0,
					carId: null,
					paid: 0,
				});
			}
		});
		setNameInput('');
	};

	const removePerson = (id: string) =>
		update((draft) => {
			draft.people = draft.people.filter((p) => p.id !== id);
			for (const person of draft.people) {
				if (person.carId === id) person.carId = null;
			}
			for (const step of draft.steps) {
				step.attendeeIds = step.attendeeIds.filter((personId) => personId !== id);
			}
			for (const poll of draft.polls) {
				poll.votes = poll.votes.filter((vote) => vote.personId !== id);
			}
		});

	const setTransport = (id: string, transport: TransportMode) =>
		update((draft) => {
			const person = draft.people.find((p) => p.id === id);
			if (!person) return;
			const wasDriver = person.transport === 'car';
			person.transport = transport;

			if (transport === 'car') {
				if (!person.seats) person.seats = 3;
			} else {
				person.carId = transport === 'passenger' ? (person.carId ?? null) : null;
				if (wasDriver) {
					// They are no longer driving, so nobody can be riding with them.
					for (const other of draft.people) {
						if (other.carId === id) other.carId = null;
					}
				}
			}
		});

	const patch = (id: string, change: Partial<Person>) =>
		update((draft) => {
			const person = draft.people.find((p) => p.id === id);
			if (person) Object.assign(person, change);
		});

	const drivers = doc.people.filter((p) => p.transport === 'car');

	return (
		<div class="stack">
			<div class="card">
				<div class="card__head">
					<div>
						<h2 class="card__title">Who is coming</h2>
						<p class="card__hint">
							Add everyone once. Then say how each person is travelling and who is
							driving.
						</p>
					</div>
					<span class="spacer" />
					<Pill tone="sky">{doc.people.length}</Pill>
				</div>

				<div class="row" style={{ gap: '8px' }}>
					<input
						class="input"
						placeholder="Add names — “Ana, Ben, Cleo”"
						value={nameInput}
						aria-label="Names to add"
						onInput={(event) => setNameInput(event.currentTarget.value)}
						onKeyDown={(event) => {
							if (event.key === 'Enter') {
								event.preventDefault();
								addPeople();
							}
						}}
					/>
					<button class="btn btn--primary" type="button" onClick={addPeople} disabled={!nameInput.trim()}>
						Add
					</button>
				</div>

				<div class="list" style={{ marginTop: '16px' }}>
					{doc.people.length === 0 ? (
						<Empty title="Nobody yet">Add the group, then assign cars and costs.</Empty>
					) : (
						doc.people.map((person) => (
							<div class="item item--stack" key={person.id} style={{ gap: '12px' }}>
								<div class="row" style={{ width: '100%' }}>
									<Avatar name={person.name} />
									<input
										class="input"
										value={person.name}
										aria-label="Person name"
										onInput={(event) => patch(person.id, { name: event.currentTarget.value })}
										style={{ flex: 1, minWidth: 0 }}
									/>
									<button
										type="button"
										class="btn btn--icon btn--ghost"
										aria-label={`Remove ${person.name}`}
										onClick={() => removePerson(person.id)}
									>
										✕
									</button>
								</div>

								<div class="grid-2" style={{ width: '100%' }}>
									<Field label="Getting there">
										<select
											class="select"
											value={person.transport}
											onChange={(event) =>
												setTransport(person.id, event.currentTarget.value as TransportMode)
											}
										>
											{TRANSPORT_ORDER.map((mode) => (
												<option key={mode} value={mode}>
													{TRANSPORT_LABELS[mode]}
												</option>
											))}
										</select>
									</Field>

									{person.transport === 'car' ? (
										<Field label="Spare seats">
											<input
												class="input"
												type="number"
												min="0"
												max="9"
												value={String(person.seats ?? 0)}
												onInput={(event) =>
													patch(person.id, {
														seats: Math.max(0, Number(event.currentTarget.value) || 0),
													})
												}
											/>
										</Field>
									) : null}

									{person.transport === 'car' ? (
										<Field label="Vehicle" hint="Optional, helps tell cars apart.">
											<input
												class="input"
												value={person.vehicleLabel ?? ''}
												placeholder="Blue Swift"
												onInput={(event) =>
													patch(person.id, { vehicleLabel: event.currentTarget.value })
												}
											/>
										</Field>
									) : null}

									{person.transport === 'passenger' ? (
										<Field label="Riding with">
											<select
												class="select"
												value={person.carId ?? ''}
												onChange={(event) =>
													patch(person.id, { carId: event.currentTarget.value || null })
												}
											>
												<option value="">Not assigned yet</option>
												{drivers.map((driver) => (
													<option key={driver.id} value={driver.id}>
														{driver.name}
														{driver.vehicleLabel ? ` · ${driver.vehicleLabel}` : ''}
													</option>
												))}
											</select>
										</Field>
									) : null}

									<Field label={`Paid so far (${doc.currency})`} hint="Fuel, tickets, deposits.">
										<AmountInput
											value={person.paid}
											onChange={(value) => patch(person.id, { paid: value })}
											ariaLabel={`Amount ${person.name} has paid`}
										/>
									</Field>
								</div>
							</div>
						))
					)}
				</div>
			</div>

			<div class="card">
				<div class="card__head">
					<div>
						<h2 class="card__title">Cars</h2>
						<p class="card__hint">
							Who is in which car. Seats are counted without the driver.
						</p>
					</div>
					<span class="spacer" />
					<button
						type="button"
						class="btn btn--sm"
						disabled={drivers.length === 0 || doc.people.length === 0}
						onClick={() => update((draft) => (draft.people = autoAssignSeats(draft.people)))}
					>
						Fill seats
					</button>
				</div>

				{plan.warnings.length > 0 ? (
					<div class="stack-sm" style={{ marginBottom: '14px' }}>
						{plan.warnings.map((warning) => (
							<div class="notice" key={warning}>
								<span aria-hidden="true">⚠️</span>
								<span>{warning}</span>
							</div>
						))}
					</div>
				) : null}

				{plan.cars.length === 0 && plan.solo.length === 0 && plan.ownWay.length === 0 ? (
					<Empty title="No transport yet">
						Mark someone as “Driving” and their car appears here.
					</Empty>
				) : (
					<div class="stack-sm">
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
										<div class="item__meta">Assign them to a car above.</div>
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

						{plan.solo.length > 0 || plan.ownWay.length > 0 ? (
							<div class="car">
								<div class="car__head">
									<div style={{ flex: 1 }}>
										<div class="item__title">Travelling separately</div>
										<div class="item__meta">No seats needed.</div>
									</div>
								</div>
								<div class="car__riders">
									{plan.solo.map((person) => (
										<Pill tone="lilac" key={person.id}>
											{person.name} · solo
										</Pill>
									))}
									{plan.ownWay.map((person) => (
										<Pill key={person.id}>{person.name} · own way</Pill>
									))}
								</div>
							</div>
						) : null}
					</div>
				)}
			</div>
		</div>
	);
}
