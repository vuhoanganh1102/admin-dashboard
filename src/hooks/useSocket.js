import { useEffect, useRef, useState, useCallback } from "react";
import { io } from "socket.io-client";

const SERVER_URL = process.env.REACT_APP_SERVER_URL || window.location.origin;

export function useSocket() {
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [stations, setStations] = useState([]);

  useEffect(() => {
    const socket = io(`${SERVER_URL}/admin`, {
      transports: ["polling", "websocket"],
      upgrade: true,
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      console.log("Admin connected to server");
      setConnected(true);
    });

    socket.on("disconnect", () => {
      console.log("Admin disconnected");
      setConnected(false);
    });

    socket.on("station-list", (list) => {
      setStations(list);
    });

    socket.on("station-online", (station) => {
      console.log(`Station online: ${station.stationId}`);
    });

    socket.on("station-offline", ({ stationId }) => {
      console.log(`Station offline: ${stationId}`);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const emit = useCallback((event, data) => {
    socketRef.current?.emit(event, data);
  }, []);

  const on = useCallback((event, callback) => {
    socketRef.current?.on(event, callback);
    return () => socketRef.current?.off(event, callback);
  }, []);

  const off = useCallback((event, callback) => {
    socketRef.current?.off(event, callback);
  }, []);

  return { socket: socketRef, connected, stations, emit, on, off };
}
