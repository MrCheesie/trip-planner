import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';

/* --------------------------------------------------------------- avatars -- */

const AVATAR_COLORS = [
	{ bg: '#ffe8e0', fg: '#a83214' },
	{ bg: '#d9f7ec', fg: '#056b4f' },
	{ bg: '#dfeaff', fg: '#1a4ea8' },
	{ bg: '#ece3ff', fg: '#4b21b5' },
	{ bg: '#fff0d0', fg: '#8a5a00' },
	{ bg: '#ffe3ed', fg: '#a32254' },
];

export function initials(name: string): string {
	const parts = name.trim().split(/\s+/).filter(Boolean);
	if (parts.length === 0) return '?';
	if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
	return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function colorFor(name: string) {
	let hash = 0;
	for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
	return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export function Avatar({ name, size = 34 }: { name: string; size?: number }) {
	const { bg, fg } = colorFor(name);
	return (
		<span
			class="avatar"
			aria-hidden="true"
			style={{ background: bg, color: fg, width: size, height: size, flexBasis: size, fontSize: size * 0.36 }}
		>
			{initials(name)}
		</span>
	);
}

/* ------------------------------------------------------------------ pills -- */

export type PillTone = 'plain' | 'coral' | 'mint' | 'sun' | 'sky' | 'lilac' | 'pink';

export function Pill({ tone = 'plain', children }: { tone?: PillTone; children: ComponentChildren }) {
	return <span class={`pill${tone === 'plain' ? '' : ` pill--${tone}`}`}>{children}</span>;
}

/* ----------------------------------------------------------------- fields -- */

interface FieldProps {
	label: string;
	hint?: string;
	children: ComponentChildren;
}

export function Field({ label, hint, children }: FieldProps) {
	return (
		<label class="field">
			<span class="field__label">{label}</span>
			{children}
			{hint ? <span class="tiny" style={{ textTransform: 'none', letterSpacing: 0 }}>{hint}</span> : null}
		</label>
	);
}

/* ---------------------------------------------------------------- notices -- */

export function Notice({
	tone = 'warn',
	children,
}: {
	tone?: 'warn' | 'error';
	children: ComponentChildren;
}) {
	return <div class={`notice${tone === 'error' ? ' notice--err' : ''}`}>{children}</div>;
}

/* -------------------------------------------------------------- empty box -- */

export function Empty({ title, children }: { title: string; children?: ComponentChildren }) {
	return (
		<div class="empty">
			<strong>{title}</strong>
			{children}
		</div>
	);
}

/* ------------------------------------------------------------- amount box -- */

/**
 * A money input that keeps its own raw text so half-typed values like "12." do
 * not get rewritten under the cursor. Only valid numbers are propagated.
 */
export function AmountInput({
	value,
	onChange,
	placeholder = '0',
	ariaLabel,
}: {
	value: number;
	onChange: (value: number) => void;
	placeholder?: string;
	ariaLabel?: string;
}) {
	const [raw, setRaw] = useState(() => (value ? String(value) : ''));

	useEffect(() => {
		// Keep in sync when something else changes the value (e.g. a reset).
		if (Number(raw) !== value && !(raw === '' && value === 0)) {
			setRaw(value ? String(value) : '');
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [value]);

	return (
		<input
			class="input"
			inputMode="decimal"
			type="text"
			aria-label={ariaLabel}
			value={raw}
			placeholder={placeholder}
			onInput={(event) => {
				const next = event.currentTarget.value;
				setRaw(next);
				const parsed = Number(next.replace(',', '.'));
				if (Number.isFinite(parsed)) onChange(parsed);
				else if (next.trim() === '') onChange(0);
			}}
		/>
	);
}

