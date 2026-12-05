import { io } from "socket.io-client";
import { SERVER_URL } from "./config";
class SocketRequestError extends Error {
  code;
  constructor(code, message) {
    super(message);
    this.name = "SocketRequestError";
    this.code = code;
  }
}
const socket = io(SERVER_URL, {
  autoConnect: false,
  transports: ["websocket", "polling"],
  reconnection: true,
  reconnectionAttempts: Number.POSITIVE_INFINITY,
  reconnectionDelay: 600,
  reconnectionDelayMax: 4e3,
  randomizationFactor: 0.4,
  timeout: 12e3
});
function emitWithAck(event, payload, timeoutMs = 1e4) {
  return new Promise((resolve, reject) => {
    socket.timeout(timeoutMs).emit(
      event,
      payload,
      (error, response) => {
        if (error) {
          reject(new SocketRequestError(
            "TIMEOUT",
            "The server did not answer in time. Check your connection and try again."
          ));
          return;
        }
        if (!response) {
          reject(new SocketRequestError("NO_RESPONSE", "The server returned an empty response."));
          return;
        }
        if (!response.ok) {
          reject(new SocketRequestError(response.error.code, response.error.message));
          return;
        }
        resolve(response.data);
      }
    );
  });
}
function waitForConnection(timeoutMs = 12e3) {
  if (socket.connected) return Promise.resolve();
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      finish();
      reject(new SocketRequestError(
        "CONNECTION_TIMEOUT",
        "Could not reach the game server. Check that it is running and try again."
      ));
    }, timeoutMs);
    const onConnect = () => {
      finish();
      resolve();
    };
    const onError = (error) => {
      finish();
      reject(new SocketRequestError(
        "CONNECTION_FAILED",
        error?.message || "Could not reach the game server."
      ));
    };
    function finish() {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      socket.off("connect", onConnect);
      socket.off("connect_error", onError);
    }
    socket.on("connect", onConnect);
    socket.on("connect_error", onError);
    socket.connect();
  });
}
function disconnectSocket() {
  socket.disconnect();
}
export {
  SocketRequestError,
  disconnectSocket,
  emitWithAck,
  socket,
  waitForConnection
};
