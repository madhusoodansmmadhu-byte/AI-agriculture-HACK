export async function api(path, body) {
  let response;
  try {
    response = await fetch('/api/' + path, body === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
  } catch {
    throw new Error('Cannot reach the local server. Try again.');
  }
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.error?.message || 'Unable to process this request.');
  return result.data;
}
export const catalog = { vegetables: [], prices: [] };
export async function loadCatalog() {
  [catalog.vegetables, catalog.prices] = await Promise.all([api('vegetables'), api('market-prices')]);
}
