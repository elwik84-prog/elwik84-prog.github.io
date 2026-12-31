export const testConfig = {
  clientId: 'test-client', clientSecret: 'test-secret',
  owners: [{ email: 'owner@example.com', name: 'Demo Owner' }]
};
export function fakeGoogle() {
  const claims = new Map();
  return {
    generateAuthUrl({ state, nonce, code_challenge }) {
      const url = new URL('https://accounts.example/authorize');
      url.search = new URLSearchParams({state, nonce, code_challenge}).toString();
      return url.toString();
    },
    async getToken({ code, codeVerifier }) {
      if (!codeVerifier || !claims.has(code)) throw new Error('Invalid code');
      return { tokens: { id_token: code } };
    },
    async verifyIdToken({ idToken, audience }) {
      if (audience !== testConfig.clientId) throw new Error('Invalid audience');
      return { getPayload: () => claims.get(idToken) };
    },
    issue(nonce, overrides = {}) {
      const code = 'code-' + claims.size;
      claims.set(code, { sub:'subject-1', email:'owner@example.com', email_verified:true, nonce, ...overrides });
      return code;
    }
  };
}
export async function testLogin(base, google, overrides = {}) {
  const start = await fetch(base + '/auth/google', { redirect:'manual' });
  const url = new URL(start.headers.get('location'));
  const flowCookie = start.headers.get('set-cookie').split(';')[0];
  const code = google.issue(url.searchParams.get('nonce'), overrides);
  const callback = await fetch(base + '/auth/google/callback?' + new URLSearchParams({
    state:url.searchParams.get('state'), code
  }), { redirect:'manual', headers:{ Cookie:flowCookie } });
  const cookies = callback.headers.getSetCookie();
  const session = cookies.find(s => s.startsWith('piano_session='))?.split(';')[0];
  return { status:callback.status, location:callback.headers.get('location'), session, cookies };
}
