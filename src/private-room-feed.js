// Optional V3 private Broadcast is an invalidation hint, never game state.
// The role-specific RPC and the existing deadline/periodic polls remain authoritative.
export function createPrivateRoomSubscriber(client) {
  const removals = new Map();
  return function subscribe(room, refresh, connected) {
    const id = room.toLowerCase();
    const topic = "room:" + id;
    let active = true, channel, highest = -1, online = false;
    function dispose() {
      if (!channel) return;
      const old = channel;
      channel = undefined;
      const removal = Promise.resolve().then(() => client.removeChannel(old)).catch(() => {});
      removals.set(topic, removal);
      removal.finally(() => {
        if (removals.get(topic) === removal) removals.delete(topic);
      });
    }
    function start() {
      if (!active) return;
      // The SDK caches channels by topic: never reuse a channel whose cleanup did not finish.
      // A failed teardown leaves this route on its normal RPC polling fallback.
      try {
        if (client.getChannels().some(c => c.topic === "realtime:" + topic)) return;
        channel = client.channel(topic, {config:{private:true}});
        channel.on("broadcast", {event:"UPDATE"}, message => {
          const payload = message?.payload;
          if (!active || !payload || payload.room_id !== id) return;
          const raw = payload.revision;
          if (typeof raw !== "number" && !(typeof raw === "string" && /^\d+$/.test(raw))) return;
          const next = Number(raw);
          if (!Number.isSafeInteger(next) || next < 0 || next <= highest) return;
          highest = next;
          refresh();
        }).subscribe(status => {
          if (!active) return;
          const wasOnline = online;
          online = status === "SUBSCRIBED";
          connected(online);
          // Rejoin also refreshes the latest RPC snapshot, even if no events arrived.
          // Only refresh once on loss; repeated failures are handled by periodic polling.
          if (online || wasOnline) refresh();
        });
      } catch {
        connected(false);
        dispose();
      }
    }
    const previous = removals.get(topic);
    if (previous) previous.then(start);
    else start();
    return () => {
      if (!active) return;
      active = false;
      dispose();
    };
  };
}
