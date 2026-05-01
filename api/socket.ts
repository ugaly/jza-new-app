// ─── Socket base configuration ───────────────────────────────────────────────
// Install socket.io-client when real-time features are needed:
//   npx expo install socket.io-client
//
// Then uncomment the block below and import createSocket where needed.

import { SOCKET_URL } from "./config";

export interface SocketConfig {
  uri: string;
  auth: { token: string };
  transports: string[];
  autoConnect: boolean;
  reconnection: boolean;
  reconnectionAttempts: number;
  reconnectionDelay: number;
}

export function getSocketConfig(token: string): SocketConfig {
  return {
    uri: SOCKET_URL,
    auth: { token },
    transports: ["websocket"],
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 2000,
  };
}

/*
import { io, Socket } from "socket.io-client";

let _socket: Socket | null = null;

export function createSocket(token: string): Socket {
  if (_socket) {
    _socket.disconnect();
  }
  const cfg = getSocketConfig(token);
  _socket = io(cfg.uri, {
    auth: cfg.auth,
    transports: cfg.transports,
    autoConnect: cfg.autoConnect,
    reconnection: cfg.reconnection,
    reconnectionAttempts: cfg.reconnectionAttempts,
    reconnectionDelay: cfg.reconnectionDelay,
  });
  return _socket;
}

export function getSocket(): Socket | null {
  return _socket;
}

export function disconnectSocket(): void {
  _socket?.disconnect();
  _socket = null;
}
*/
