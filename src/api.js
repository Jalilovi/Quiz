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

export async function restoreAuth() {
  if (!client) return { session: null };
  const url = new URL(location.href);
  const fragment = new URLSearchParams(url.hash.slice(1));
  const code = url.searchParams.get('code');
  const pendingGoogle = sessionStorage.getItem('quiz-google-pending');
  sessionStorage.removeItem('quiz-google-pending');
  const failure = pendingGoogle && !code || url.searchParams.has('error') || url.searchParams.has('error_code') || fragment.has('error');
  if (code || failure) {
    for (const name of ['code', 'error', 'error_code', 'error_description']) url.searchParams.delete(name);
    url.hash = failure && fragment.has('error') ? '' : url.hash;
    history.replaceState(null, '', url);
    try {
      if (failure) throw new Error('oauthError');
      return { ...(await unwrap(client.auth.exchangeCodeForSession(code))), callback: true };
    } catch {
      return { session: null, callback: true, error: 'oauthError' };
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
