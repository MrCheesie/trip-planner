import type { APIRoute } from 'astro';
import { errorResponse, isValidId, jsonResponse, readDocBody } from '../../../lib/api';
import { serverCreateTrip, serverListTrips } from '../../../lib/serverStore';

export const prerender = false;

/** GET /api/trips?ids=a,b,c — summaries for the trips this device has opened. */
export const GET: APIRoute = async ({ url }) => {
	try {
		const ids = (url.searchParams.get('ids') ?? '')
			.split(',')
			.map((value) => value.trim())
			.filter(isValidId)
			.slice(0, 50);

		return jsonResponse({ trips: await serverListTrips(ids) });
	} catch (error) {
		return errorResponse(error);
	}
};

/** POST /api/trips — create a trip. Body: { doc: TripDoc } */
export const POST: APIRoute = async ({ request }) => {
	try {
		const doc = await readDocBody(request);
		const trip = await serverCreateTrip(doc);
		return jsonResponse({ trip }, 201);
	} catch (error) {
		return errorResponse(error);
	}
};
