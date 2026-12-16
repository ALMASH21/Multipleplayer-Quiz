export function createSocketRateLimiter({ limit, windowMs }) {
  const events = new Map();
  let lastSweep = 0;

  function sweep(now) {
    if (now - lastSweep < windowMs) return;
    lastSweep = now;
    for (const [key, entry] of events) {
      if (now - entry.startedAt >= windowMs) events.delete(key);
    }
  }

  return {
    allow(key, eventName) {
      const now = Date.now();
      sweep(now);
      const mapKey = `${key}:${eventName}`;
      const previous = events.get(mapKey);
      const current = previous && now - previous.startedAt < windowMs
        ? previous
        : { startedAt: now, count: 0 };

      current.count += 1;
      events.set(mapKey, current);
      return current.count <= limit;
    },
    clear(key) {
      for (const mapKey of events.keys()) {
        if (mapKey.startsWith(`${key}:`)) events.delete(mapKey);
      }
    },
    clearSocket(socketId) {
      this.clear(socketId);
    },
  };
}
