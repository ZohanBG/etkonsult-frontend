import { io, Socket } from 'socket.io-client';
import { getFingerprint } from './fingerprint';
import { env } from './env';

let socket: Socket | null = null;

/**
 * Get or create the shared socket.io connection.
 * Call connectSocket() to actually connect.
 */
export function getSocket(): Socket | null {
  return socket;
}

/**
 * Connect the socket with auth (fingerprint from cookie + handshake).
 * Safe to call multiple times — only connects once.
 */
export async function connectSocket(): Promise<Socket> {
  if (socket?.connected) return socket;

  const fingerprint = await getFingerprint();

  if (!socket) {
    socket = io(env.apiUrl, {
      withCredentials: true,
      autoConnect: false,
      auth: { fingerprint },
      reconnection: true,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 60000,
      reconnectionAttempts: 10,
    });
  } else {
    // Update auth in case fingerprint changed
    socket.auth = { fingerprint };
  }

  socket.connect();
  return socket;
}

/**
 * Disconnect and destroy the socket instance.
 */
export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
