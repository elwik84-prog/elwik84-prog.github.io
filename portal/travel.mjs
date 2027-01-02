// Address suggestions and driving distance from Google. The key stays on the server.
const MILE = 1609.344;
const fail = (message, status) => { throw Object.assign(new Error(message), { status }); };

export function createTravel({ key, from = 'Chelmsford, Essex, UK', request = fetch } = {}) {
  const ask = async (url, mask, body) => {
    if (!key) fail('Distance lookup is not set up', 503);
    let response;
    try {
      response = await request(url, { method: 'POST', signal: AbortSignal.timeout(6000),
        headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': mask }, body: JSON.stringify(body) });
    } catch { fail('Distance lookup is unavailable', 502); }
    if (!response.ok) fail('Distance lookup is unavailable', 502);
    return response.json();
  };
  return {
    ready: Boolean(key),
    async suggest(input, language) {
      const text = typeof input === 'string' ? input.trim().slice(0, 120) : '';
      if (text.length < 3) return { places: [] };
      const data = await ask('https://places.googleapis.com/v1/places:autocomplete',
        'suggestions.placePrediction.placeId,suggestions.placePrediction.text.text',
        { input: text, includedRegionCodes: ['gb'], languageCode: language === 'pl' ? 'pl' : 'en-GB',
          locationBias: { circle: { center: { latitude: 51.7356, longitude: 0.4685 }, radius: 50000 } } });
      return { places: (data.suggestions || []).map(s => s.placePrediction).filter(p => p?.placeId && p.text?.text)
        .slice(0, 5).map(p => ({ id: p.placeId, text: p.text.text })) };
    },
    // One-way driving distance, to a tenth of a mile.
    async distance(id) {
      if (typeof id !== 'string' || !/^[\w-]{5,300}$/.test(id)) fail('Choose a location from the list', 400);
      const data = await ask('https://routes.googleapis.com/directions/v2:computeRoutes', 'routes.distanceMeters',
        { origin: { address: from }, destination: { placeId: id }, travelMode: 'DRIVE', routingPreference: 'TRAFFIC_UNAWARE' });
      if (!data.routes?.length) fail('No driving route found', 404);
      const miles = Math.round((data.routes[0].distanceMeters || 0) / MILE * 10) / 10;
      return { miles, tooFar: miles > 30 };
    },
  };
}
