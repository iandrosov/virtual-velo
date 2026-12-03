const CALLBACK_NAME = '__onGoogleMapsLoaded';
/** @type {Promise<typeof google.maps> | undefined} */
let mapsPromise;

/** @param {string | undefined} apiKey */
export function loadGoogleMaps(apiKey) {
  mapsPromise ??= new Promise((resolve, reject) => {
    window[CALLBACK_NAME] = () => resolve(google.maps);
    const params = new URLSearchParams({
      callback: CALLBACK_NAME,
      v: 'weekly',
      libraries: 'geometry',
      loading: 'async',
    });
    if (apiKey) params.set('key', apiKey);
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?${params}`;
    script.async = true;
    script.onerror = () => reject(new Error('Failed to load Google Maps'));
    document.head.append(script);
  });
  return mapsPromise;
}
