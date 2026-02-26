import React, { useState, useRef, useCallback } from "react";
import { useSocket } from "./hooks/useSocket";
import { useWebRTC } from "./hooks/useWebRTC";
import StationCard from "./components/StationCard";
import RemoteViewer from "./components/RemoteViewer";

function App() {
  const { connected, stations, emit, on, off } = useSocket();
  const { connectToStation, disconnect } = useWebRTC({ emit, on, off });

  const [viewingStation, setViewingStation] = useState(null);
  const videoRef = useRef(null);

  // ---- Actions ----
  const handleView = useCallback(
    async (station) => {
      if (viewingStation?.socketId === station.socketId) {
        // Toggle off
        disconnect();
        if (videoRef.current) {
          videoRef.current.srcObject = null;
        }
        setViewingStation(null);
        return;
      }

      setViewingStation(station);
      try {
        // connectToStation trả về Promise<MediaStream>
        const stream = await connectToStation(station.socketId);

        // Set video source SAU KHI nhận được stream
        if (videoRef.current && stream) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      } catch (e) {
        console.error("Connection failed:", e);
        setViewingStation(null);
      }
    },
    [viewingStation, connectToStation, disconnect],
  );

  const handleCloseViewer = useCallback(() => {
    disconnect();
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setViewingStation(null);
  }, [disconnect]);

  const handleLock = useCallback(
    (station) => {
      if (window.confirm(`Khóa máy ${station.stationId}?`)) {
        emit("lock-station", { stationSocketId: station.socketId });
      }
    },
    [emit],
  );

  const handleUnlock = useCallback(
    (station) => {
      emit("unlock-station", { stationSocketId: station.socketId });
    },
    [emit],
  );

  const handleMessage = useCallback(
    (station) => {
      const message = window.prompt(`Gửi tin nhắn đến ${station.stationId}:`);
      if (message) {
        emit("message-station", { stationSocketId: station.socketId, message });
      }
    },
    [emit],
  );

  const handleShutdown = useCallback(
    (station) => {
      if (
        window.confirm(
          `⚠️ Tắt máy ${station.stationId}? Máy sẽ tắt sau 30 giây.`,
        )
      ) {
        emit("shutdown-station", { stationSocketId: station.socketId });
      }
    },
    [emit],
  );

  const handleRestart = useCallback(
    (station) => {
      if (window.confirm(`Restart máy ${station.stationId}?`)) {
        emit("restart-station", { stationSocketId: station.socketId });
      }
    },
    [emit],
  );

  // ---- Bulk actions ----
  const handleBulkAction = useCallback(
    (command) => {
      const stationSocketIds = stations.map((s) => s.socketId);
      if (stationSocketIds.length === 0) return;

      const actions = {
        "lock-station": "Khóa tất cả máy?",
        "unlock-station": "Mở khóa tất cả máy?",
        "shutdown-station": "⚠️ Tắt tất cả máy?",
        "restart-station": "Restart tất cả máy?",
      };

      if (window.confirm(actions[command])) {
        emit("broadcast-command", { command, stationSocketIds });
      }
    },
    [stations, emit],
  );

  const onlineCount = stations.filter((s) => s.status === "online").length;

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0f172a",
        color: "#f1f5f9",
        fontFamily: "'Segoe UI', -apple-system, sans-serif",
      }}
    >
      {/* Header */}
      <header
        style={{
          background: "#1e293b",
          borderBottom: "1px solid #334155",
          padding: "16px 24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>
            🖥️ Quản lý phòng Net
          </h1>
          <div style={{ fontSize: 13, color: "#94a3b8", marginTop: 4 }}>
            <span
              style={{
                display: "inline-block",
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: connected ? "#22c55e" : "#ef4444",
                marginRight: 6,
              }}
            />
            {connected ? "Đã kết nối server" : "Mất kết nối"}
            <span style={{ margin: "0 12px" }}>|</span>
            <strong style={{ color: "#3b82f6" }}>{onlineCount}</strong> máy
            online / {stations.length} tổng
          </div>
        </div>

        {/* Bulk actions */}
        <div style={{ display: "flex", gap: 8 }}>
          <BulkButton
            onClick={() => handleBulkAction("lock-station")}
            color="#f59e0b"
            label="🔒 Khóa tất cả"
          />
          <BulkButton
            onClick={() => handleBulkAction("unlock-station")}
            color="#22c55e"
            label="🔓 Mở tất cả"
          />
          <BulkButton
            onClick={() => handleBulkAction("restart-station")}
            color="#f97316"
            label="🔄 Restart tất cả"
          />
          <BulkButton
            onClick={() => handleBulkAction("shutdown-station")}
            color="#ef4444"
            label="⏻ Tắt tất cả"
          />
        </div>
      </header>

      {/* Station grid */}
      <main style={{ padding: 24 }}>
        {stations.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "60px 20px",
              color: "#64748b",
            }}
          >
            <div style={{ fontSize: 48, marginBottom: 16 }}>🖥️</div>
            <h2 style={{ color: "#94a3b8" }}>Chưa có máy trạm nào kết nối</h2>
            <p>Khởi chạy Station Agent trên các máy trạm để bắt đầu.</p>
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
              gap: 16,
            }}
          >
            {stations.map((station) => (
              <StationCard
                key={station.socketId}
                station={station}
                isViewing={viewingStation?.socketId === station.socketId}
                onView={handleView}
                onLock={handleLock}
                onUnlock={handleUnlock}
                onMessage={handleMessage}
                onShutdown={handleShutdown}
                onRestart={handleRestart}
              />
            ))}
          </div>
        )}
      </main>

      {/* Remote viewer overlay */}
      <RemoteViewer
        station={viewingStation}
        videoRef={videoRef}
        emit={emit}
        onClose={handleCloseViewer}
      />
    </div>
  );
}

function BulkButton({ onClick, color, label }) {
  return (
    <button
      onClick={onClick}
      style={{
        background: "transparent",
        border: `1px solid ${color}`,
        color,
        padding: "6px 14px",
        borderRadius: 6,
        cursor: "pointer",
        fontSize: 13,
        fontWeight: 600,
      }}
      onMouseEnter={(e) => {
        e.target.style.background = color;
        e.target.style.color = "#fff";
      }}
      onMouseLeave={(e) => {
        e.target.style.background = "transparent";
        e.target.style.color = color;
      }}
    >
      {label}
    </button>
  );
}

export default App;
