let csrf = '';
export async function api(path, options = {}) {
  const { body, ...rest } = options;
  const headers = { ...options.headers };
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  if (options.method && options.method !== 'GET') headers['x-csrf-token'] = csrf;
  const response = await fetch('/api' + path, {
    ...rest,
    headers,
    credentials: 'include',
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({ error: 'Unexpected server response' }));
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event('session-expired'));
    throw new Error(data.error || 'Request failed');
  }
  if (data.csrf) csrf = data.csrf;
  return data;
}
export async function download(path, name) {
  const response = await fetch('/api' + path, { credentials: 'include' });
  if (!response.ok) throw new Error('Export failed. Check your permissions and try again.');
  const url = URL.createObjectURL(await response.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
