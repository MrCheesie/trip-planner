import { useEffect, useState } from 'preact/hooks';
import { countdown, formatDateTime, formatTimeOfDay } from '../lib/compute';

/**
 * The big number. Ticks once a second while the tab is open, and re-syncs
 * whenever it becomes visible again so a sleeping laptop does not show stale
 * numbers.
 */
export function Countdown({ target }: { target: string }) {
	const [now, setNow] = useState<number | null>(null);

	useEffect(() => {
		const tick = () => setNow(Date.now());
		tick();
		const id = window.setInterval(tick, 1000);
		document.addEventListener('visibilitychange', tick);
		return () => {
			window.clearInterval(id);
			document.removeEventListener('visibilitychange', tick);
		};
	}, []);

	const parsed = new Date(target);
	if (Number.isNaN(parsed.getTime())) {
		return (
			<div class="countdown">
				<div class="countdown__label">Countdown</div>
				<div class="countdown__sub">Pick a date to start the countdown.</div>
			</div>
		);
	}

	// Before the first tick (i.e. during server rendering) show the date but no
	// ticking numbers, so the markup is identical on server and client.
	if (now === null) {
		return (
			<div class="countdown">
				<div class="countdown__label">
					<span>Counting down</span>
					<span aria-hidden="true">·</span>
					<span>
						{formatDateTime(target)} at {formatTimeOfDay(target)}
					</span>
				</div>
				<div class="countdown__big">
					—
					<span>days</span>
				</div>
				<div class="countdown__sub">
					{formatDateTime(target)} at {formatTimeOfDay(target)}
				</div>
			</div>
		);
	}

	const c = countdown(target, now);

	// The headline unit: days if there is at least one, otherwise hours, then minutes.
	let big: number;
	let unit: string;
	if (c.past) {
		big = c.days;
		unit = c.days === 1 ? 'day ago' : 'days ago';
	} else if (c.days >= 1) {
		big = c.days;
		unit = c.days === 1 ? 'day' : 'days';
	} else if (c.hours >= 1) {
		big = c.hours;
		unit = c.hours === 1 ? 'hour' : 'hours';
	} else {
		big = c.minutes;
		unit = c.minutes === 1 ? 'minute' : 'minutes';
	}

	const units = [
		{ value: c.days, label: 'days' },
		{ value: c.hours, label: 'hrs' },
		{ value: c.minutes, label: 'min' },
		{ value: c.seconds, label: 'sec' },
	];

	return (
		<div class="countdown">
			<div class="countdown__label">
				<span>{c.past ? 'This trip has started' : 'Counting down'}</span>
				<span aria-hidden="true">·</span>
				<span>
					{formatDateTime(target)} at {formatTimeOfDay(target)}
				</span>
			</div>

			<div class="countdown__big" aria-live="off">
				{big}
				<span>{unit}</span>
			</div>

			<div class="countdown__sub">
				{c.label}
				{c.past ? '' : ' — see you there'}
			</div>

			<div class="countdown__clock">
				{units.map((u) => (
					<div class="countdown__unit" key={u.label}>
						<b>{String(u.value).padStart(2, '0')}</b>
						<i>{u.label}</i>
					</div>
				))}
			</div>
		</div>
	);
}
