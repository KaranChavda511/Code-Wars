import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { toast } from 'sonner';
import { SOCKET_URL } from '../config.js';
import { getToken } from '../services/session.js';
import { useAuth } from './AuthContext.jsx';

const SocketContext = createContext(null);

/**
 * One shared socket for the whole app. It opens when a user signs in and closes on logout,
 * so components only subscribe to events (and must unsubscribe their own handlers).
 */
export const SocketProvider = ({ children }) => {
  const { user } = useAuth();
  const userId = user?.id ?? user?._id;
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    const token = getToken();
    if (!userId || !token) return;

    const newSocket = io(SOCKET_URL, {
      auth: { token },
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    let reconnecting = false;
    // A reconnect turns the same toast from "Reconnecting…" into "Reconnected" (Sonner animates the swap).
    newSocket.on('connect', () => {
      if (reconnecting) toast.success('Reconnected', { id: 'socket-reconnect', duration: 2000 });
      reconnecting = false;
    });
    newSocket.on('connect_error', (err) => {
      toast.error(`Connection error: ${err.message}`, { id: 'socket-error' });
    });
    // Reconnection events live on the Manager (socket.io), not on the socket.
    newSocket.io.on('reconnect_attempt', (attempt) => {
      reconnecting = true;
      toast.loading('Reconnecting…', { id: 'socket-reconnect', description: `Attempt ${attempt} of 5` });
    });
    newSocket.io.on('reconnect_failed', () => {
      toast.error('Could not reconnect to the server', { id: 'socket-reconnect' });
    });

    // eslint-disable-next-line react-hooks/set-state-in-effect -- publishes the connection this effect owns
    setSocket(newSocket);
    return () => {
      newSocket.disconnect();
      setSocket(null);
    };
  }, [userId]);

  return <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>;
};

/** The shared socket, or `null` while signed out / not yet connected. */
export const useSocket = () => useContext(SocketContext);
