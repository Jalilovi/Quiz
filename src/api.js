import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const client = url && key ? createClient(url, key, {
  auth: { flowType: 'pkce', detectSessionInUrl: false },
}) : null;

export const callbackUrl = new URL('./', location.href).href;

export async function unwrap(request) {
  if (!client) throw new Error('missingConfig');
  const { data, error } = await request;
  if (error) throw error;
  return data;
}

export function rpc(name, args) {
  return unwrap(client?.rpc('quiz_' + name, args));
}

export async function requireGoogleProvider() {
  if (!client) throw new Error('missingConfig');
  const response = await fetch(`${url}/auth/v1/settings`, {
    headers: { apikey: key }, signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error('oauthError');
  if (!(await response.json()).external?.google) throw new Error('googleUnavailable');
}

export async function restoreAuth() {
  if (!client) return { session: null };
  const url = new URL(location.href);
  const fragment = new URLSearchParams(url.hash.slice(1));
  const code = url.searchParams.get('code');
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type') ?? fragment.get('type');
  const legacyLink = fragment.has('access_token') && fragment.has('refresh_token') && ['signup', 'recovery', 'magiclink'].includes(type);
  const pendingGoogle = sessionStorage.getItem('quiz-google-pending');
  sessionStorage.removeItem('quiz-google-pending');
  const failure = (pendingGoogle && !code) || url.searchParams.has('error') || url.searchParams.has('error_code') || fragment.has('error');
  if (code || tokenHash || legacyLink || failure) {
    try {
      if (failure) throw new Error('oauthError');
      let result;
      if (code) result = await unwrap(client.auth.exchangeCodeForSession(code));
      else if (legacyLink) result = await unwrap(client.auth.setSession({
        access_token: fragment.get('access_token'), refresh_token: fragment.get('refresh_token'),
      }));
      else {
        if (!['email', 'signup', 'recovery'].includes(type)) throw new Error('oauthError');
        result = await unwrap(client.auth.verifyOtp({ token_hash: tokenHash, type }));
      }
      return { ...result, callback: true, recovery: type === 'recovery' || result.redirectType === 'recovery' };
    } catch {
      return { session: null, callback: true, error: tokenHash || legacyLink || type ? 'emailLinkError' : 'oauthError' };
    } finally {
      for (const name of ['code', 'token_hash', 'type', 'sb_flow_id', 'error', 'error_code', 'error_description']) url.searchParams.delete(name);
      if (legacyLink || fragment.has('error')) url.hash = '';
      history.replaceState(null, '', url);
    }
  }
  return unwrap(client.auth.getSession());
}

export function roomFeed(room, callback) {
  if (!client) return () => {};
  const channel = client.channel('room-' + room).on('postgres_changes', {
    event: 'UPDATE', schema: 'public', table: 'quiz_room_feed', filter: 'room_id=eq.' + room,
  }, callback).subscribe(status => {
    if (status === 'SUBSCRIBED') callback();
  });
  return () => { void client.removeChannel(channel); };
}
