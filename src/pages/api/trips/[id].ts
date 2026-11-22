import type { APIRoute } from 'astro';
import { ApiError, errorResponse, isValidId, jsonResponse, readDocBody } from '../../../lib/api';
import { serverGetTrip, serverSaveTrip } from '../../../lib/serverStore';

export const prerender = false;

function requireId(id: string | undefined): string {
	if (!isValidId(id)) {
		throw new ApiError('That is not a valid trip id.', 400, 'bad-id');
	}
	return id;
}

/** GET /api/trips/:id — the full trip document. */
export const GET: APIRoute = async ({ params }) => {
	try {
		const id = requireId(params.id);
		const trip = await serverGetTrip(id);
		if (!trip) {
			return jsonResponse({ error: 'This trip does not exist.', code: 'not-found' }, 404);
		}
		return jsonResponse({ trip });
	} catch (error) {
		return errorResponse(error);
	}
};

/** PUT /api/trips/:id — replace the trip document. Body: { doc: TripDoc } */
export const PUT: APIRoute = async ({ params, request }) => {
	try {
		const id = requireId(params.id);
		const doc = await readDocBody(request);
		const trip = await serverSaveTrip(id, doc);
		return jsonResponse({ trip });
	} catch (error) {
		return errorResponse(error);
	}
};
