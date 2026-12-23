// Talks to the FloodSense server. Every function returns the JSON the server sends back,
// or throws an Error with the server's message and the HTTP status (no status means the
// server could not be reached).

async function request(path, options = {}) {
  const res = await fetch('/api' + path, options);
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const error = new Error(body?.error || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return body;
}

const send = (method, data) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(data)
});

const id = value => encodeURIComponent(value);
const withToken = (options, token) => ({ ...options, headers: { ...options.headers, 'X-SOS-Token': token || '' } });

export const api = {
  forecast: () => request('/forecast'),

  reports: () => request('/reports'),
  createReport: formData => request('/reports', { method: 'POST', body: formData }),
  removeReport: (reportId, token) => request(`/reports/${id(reportId)}`, { method: 'DELETE', headers: { 'X-Report-Token': token } }),

  shelters: () => request('/shelters'),

  listSos: () => request('/sos'),
  createSos: data => request('/sos', send('POST', data)),
  getSos: sosId => request(`/sos/${id(sosId)}`),
  answerSos: (sosId, token, answer) => request(`/sos/${id(sosId)}/answer`, withToken(send('POST', { answer }), token)),
  cancelSos: (sosId, token) => request(`/sos/${id(sosId)}`, withToken({ method: 'DELETE' }, token)),

  aid: () => request('/aid'),
  createAid: data => request('/aid', send('POST', data)),
  respondAid: (postId, name) => request(`/aid/${id(postId)}/respond`, send('POST', { name })),
  connectAid: (needId, offerId) => request(`/aid/${id(needId)}/connect`, send('POST', { offerId })),

  setSimulation: scenario => request('/simulation', send('PUT', { scenario }))
};
