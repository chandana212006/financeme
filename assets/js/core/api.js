/* financeme — JSON API client (CSRF-aware) */
FM.api = (function () {
  'use strict';
  const csrf = () => document.querySelector('meta[name="csrf-token"]').content;

  class ApiError extends Error {
    constructor(message, status, fields) {
      super(message);
      this.status = status;
      this.fields = fields || {};
    }
  }

  async function request(method, url, body) {
    const opts = { method, credentials: 'same-origin', headers: { Accept: 'application/json' } };
    if (method !== 'GET') opts.headers['X-CSRF-Token'] = csrf();
    if (body instanceof FormData) opts.body = body;
    else if (body !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    let res;
    try {
      res = await fetch(url, opts);
    } catch (e) {
      throw new ApiError('Can’t reach the server. Check your connection and try again.', 0);
    }
    let data = null;
    try { data = await res.json(); } catch (e) { /* non-JSON */ }
    if (res.status === 401) {
      window.location.href = 'login.php';
      throw new ApiError('Signed out', 401);
    }
    if (!res.ok || !data || data.ok === false) {
      throw new ApiError((data && data.error) || `Request failed (${res.status}).`, res.status, data && data.fields);
    }
    return data;
  }

  return {
    ApiError,
    get: (url) => request('GET', url),
    post: (url, body) => request('POST', url, body ?? {}),
    put: (url, body) => request('PUT', url, body ?? {}),
    del: (url) => request('DELETE', url),
  };
})();
