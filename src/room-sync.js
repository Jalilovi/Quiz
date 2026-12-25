// Coalesce refresh signals received during a request, without overlapping RPCs.
// A separate gate belongs to each route; late responses never affect another room.
export function createRoomSyncGate() {
  let active = false;
  let trailing = false;
  return {
    begin(urgent = false) {
      if (active) {
        if (urgent) trailing = true;
        return false;
      }
      active = true;
      return true;
    },
    finish() {
      active = false;
      const followUp = trailing;
      trailing = false;
      return followUp;
    },
  };
}

// Keep fallback polls from all landing in the same 250 ms tick after a room event.
export function roomPollDelay({ host, phase, hasQuestion, connected, jitter }) {
  if (host) return 1200;
  if (phase === 'question' && !hasQuestion) return 500 + Math.floor(jitter / 4);
  if (phase === 'lobby' && !connected) return 1000 + Math.floor(jitter / 2);
  return 4000 + jitter;
}

// If a phase notification is lost, make one staggered refresh near the known
// deadline rather than waiting a full fallback period. The server remains the
// sole authority on phase and answer acceptance; never advance on the client.
export function shouldPollRoom({ now, lastSync, delay, ends, offset, jitter, host, phase }) {
  if (now - lastSync >= delay) return true;
  if (host || phase !== 'question') return false;
  const deadline = Date.parse(ends) - offset;
  const boundary = deadline + 500 + jitter;
  return Number.isFinite(boundary) && lastSync < boundary && now >= boundary;
}
