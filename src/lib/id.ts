const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';

/**
 * Short, URL-friendly id. 8 characters from a 32-letter alphabet is ~1.1e12
 * combinations, and the alphabet skips look-alikes (0/o, 1/l/i) so ids survive
 * being read aloud or typed from a screenshot.
 */
export function newId(length = 8): string {
	const bytes = new Uint8Array(length);
	crypto.getRandomValues(bytes);
	let out = '';
	for (const byte of bytes) out += ALPHABET[byte % ALPHABET.length];
	return out;
}

/** Same alphabet, used for ids inside a document (people, steps, polls). */
export function newLocalId(prefix: string): string {
	return `${prefix}_${newId(6)}`;
}
