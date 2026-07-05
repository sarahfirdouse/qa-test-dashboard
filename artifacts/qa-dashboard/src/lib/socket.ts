import { io, Socket } from "socket.io-client";

let socketInstance: Socket | null = null;

export const getSocket = () => {
  if (!socketInstance) {
    const path = import.meta.env.BASE_URL.replace(/\/$/, '') + '/ws/socket.io';
    socketInstance = io({ path });
  }
  return socketInstance;
};
