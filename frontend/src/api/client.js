let csrfToken = null;

export function setCSRFToken(token) {
  csrfToken = token || null;
}

async function request(path, { method = 'GET', body, headers = {} } = {}) {
  const requestHeaders = {
    'Content-Type': 'application/json',
    ...headers,
  };
  if (method !== 'GET' && csrfToken) requestHeaders['X-CSRF-Token'] = csrfToken;

  const res = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: requestHeaders,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    if (res.status === 401 && path !== '/api/auth/login' && path !== '/api/auth/me') {
      window.dispatchEvent(new Event('devboard:unauthorized'));
    }
    const error = new Error((data && data.error) || `HTTP ${res.status}`);
    error.status = res.status;
    error.data = data;
    throw error;
  }
  return data;
}

export const api = {
  get:    (path)       => request(path),
  post:   (path, body) => request(path, { method: 'POST',  body }),
  patch:  (path, body) => request(path, { method: 'PATCH', body }),
  delete: (path)       => request(path),
};
