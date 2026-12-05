export function createSocketRateLimiter({ limit, windowMs }) {
  const events = new Map();

  return {
    allow(socketId, eventName) {
      const now = Date.now();
      const key = `${socketId}:${eventName}`;
      const previous = events.get(key);
      const current = previous && now - previous.startedAt < windowMs
        ? previous
        : { startedAt: now, count: 0 };

      current.count += 1;
      events.set(key, current);
      return current.count <= limit;
    },
    clearSocket(socketId) {
      for (const key of events.keys()) {
        if (key.startsWith(`${socketId}:`)) events.delete(key);
      }
    },
  };
}
