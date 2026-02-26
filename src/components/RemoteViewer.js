import React, { useEffect, useCallback, useRef, useState } from "react";

/**
 * RemoteViewer - Hiển thị màn hình station và bắt sự kiện chuột/bàn phím
 *
 * Mouse events: move, click, dblclick, contextmenu, scroll
 * Keyboard events: keydown, keyup
 *
 * Tọa độ chuột được tính theo tỷ lệ video thực tế (không phải kích thước hiển thị)
 */
function RemoteViewer({ station, videoRef, emit, onClose }) {
  const containerRef = useRef(null);
  const [isControlEnabled, setIsControlEnabled] = useState(false);
  const [cursorPos, setCursorPos] = useState({ x: 0, y: 0 });

  // Calculate actual coordinates on station screen
  const getStationCoords = useCallback(
    (e) => {
      const video = videoRef.current;
      if (!video) return null;

      const rect = video.getBoundingClientRect();

      // Video's actual rendered size (respecting aspect ratio)
      const videoAspect = video.videoWidth / video.videoHeight;
      const containerAspect = rect.width / rect.height;

      let renderWidth, renderHeight, offsetX, offsetY;

      if (containerAspect > videoAspect) {
        // Container wider than video - black bars on sides
        renderHeight = rect.height;
        renderWidth = rect.height * videoAspect;
        offsetX = (rect.width - renderWidth) / 2;
        offsetY = 0;
      } else {
        // Container taller than video - black bars top/bottom
        renderWidth = rect.width;
        renderHeight = rect.width / videoAspect;
        offsetX = 0;
        offsetY = (rect.height - renderHeight) / 2;
      }

      // Mouse position relative to video render area
      const relX = e.clientX - rect.left - offsetX;
      const relY = e.clientY - rect.top - offsetY;

      // Out of bounds check
      if (relX < 0 || relX > renderWidth || relY < 0 || relY > renderHeight) {
        return null;
      }

      // Scale to station's actual screen resolution
      const x = (relX / renderWidth) * video.videoWidth;
      const y = (relY / renderHeight) * video.videoHeight;

      return {
        x: Math.round(x),
        y: Math.round(y),
        screenWidth: video.videoWidth,
        screenHeight: video.videoHeight,
      };
    },
    [videoRef],
  );

  // ---- Mouse handlers ----
  const handleMouseMove = useCallback(
    (e) => {
      if (!isControlEnabled || !station) return;
      const coords = getStationCoords(e);
      if (!coords) return;

      setCursorPos({ x: e.clientX, y: e.clientY });

      emit("mouse-move", {
        stationSocketId: station.socketId,
        ...coords,
      });
    },
    [isControlEnabled, station, emit, getStationCoords],
  );

  const handleMouseDown = useCallback(
    (e) => {
      if (!isControlEnabled || !station) return;
      e.preventDefault();

      const coords = getStationCoords(e);
      if (!coords) return;

      const buttonMap = { 0: "left", 1: "middle", 2: "right" };

      emit("mouse-click", {
        stationSocketId: station.socketId,
        button: buttonMap[e.button] || "left",
        type: "mousedown",
        double: false,
        ...coords,
      });
    },
    [isControlEnabled, station, emit, getStationCoords],
  );

  const handleMouseUp = useCallback(
    (e) => {
      if (!isControlEnabled || !station) return;
      e.preventDefault();

      const coords = getStationCoords(e);
      if (!coords) return;

      const buttonMap = { 0: "left", 1: "middle", 2: "right" };

      emit("mouse-up", {
        stationSocketId: station.socketId,
        button: buttonMap[e.button] || "left",
        ...coords,
      });
    },
    [isControlEnabled, station, emit, getStationCoords],
  );

  const handleDblClick = useCallback(
    (e) => {
      if (!isControlEnabled || !station) return;
      e.preventDefault();

      const coords = getStationCoords(e);
      if (!coords) return;

      emit("mouse-click", {
        stationSocketId: station.socketId,
        button: "left",
        type: "mousedown",
        double: true,
        ...coords,
      });
    },
    [isControlEnabled, station, emit, getStationCoords],
  );

  const handleContextMenu = useCallback(
    (e) => {
      if (!isControlEnabled) return;
      e.preventDefault(); // Prevent browser context menu
    },
    [isControlEnabled],
  );

  const handleWheel = useCallback(
    (e) => {
      if (!isControlEnabled || !station) return;
      e.preventDefault();

      emit("mouse-scroll", {
        stationSocketId: station.socketId,
        deltaX: Math.sign(e.deltaX) * 3,
        deltaY: Math.sign(e.deltaY) * 3,
      });
    },
    [isControlEnabled, station, emit],
  );

  // ---- Keyboard handlers ----
  const handleKeyDown = useCallback(
    (e) => {
      if (!isControlEnabled || !station) return;
      e.preventDefault();
      e.stopPropagation();

      // Build modifiers array
      const modifiers = [];
      if (e.ctrlKey) modifiers.push("ctrl");
      if (e.altKey) modifiers.push("alt");
      if (e.shiftKey) modifiers.push("shift");
      if (e.metaKey) modifiers.push("meta");

      emit("key-down", {
        stationSocketId: station.socketId,
        key: e.key,
        code: e.code,
        keyCode: e.keyCode,
        modifiers,
      });
    },
    [isControlEnabled, station, emit],
  );

  const handleKeyUp = useCallback(
    (e) => {
      if (!isControlEnabled || !station) return;
      e.preventDefault();
      e.stopPropagation();

      emit("key-up", {
        stationSocketId: station.socketId,
        key: e.key,
        code: e.code,
        keyCode: e.keyCode,
      });
    },
    [isControlEnabled, station, emit],
  );

  // Register keyboard events on window when control is enabled
  useEffect(() => {
    if (!isControlEnabled) return;

    const onKeyDown = (e) => handleKeyDown(e);
    const onKeyUp = (e) => handleKeyUp(e);

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);

    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
    };
  }, [isControlEnabled, handleKeyDown, handleKeyUp]);

  // Disable control when viewer closes
  useEffect(() => {
    if (!station) {
      setIsControlEnabled(false);
    }
  }, [station]);

  if (!station) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0, 0, 0, 0.95)",
        zIndex: 1000,
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Toolbar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "8px 16px",
          background: "#1e293b",
          borderBottom: "1px solid #334155",
          zIndex: 1001,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 14, color: "#e2e8f0" }}>
            🖥️ {station.stationId} ({station.stationIp})
          </span>
          <span
            style={{
              fontSize: 12,
              color: "#94a3b8",
              background: "#334155",
              padding: "2px 8px",
              borderRadius: 4,
            }}
          >
            {station.screenInfo
              ? `${station.screenInfo.width}x${station.screenInfo.height}`
              : ""}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {/* Remote Control Toggle */}
          <button
            onClick={() => setIsControlEnabled((prev) => !prev)}
            style={{
              background: isControlEnabled ? "#22c55e" : "#475569",
              color: "#fff",
              border: "none",
              padding: "6px 16px",
              borderRadius: 6,
              cursor: "pointer",
              fontSize: 13,
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            {isControlEnabled ? "🎮 Điều khiển: BẬT" : "🎮 Điều khiển: TẮT"}
          </button>

          {/* Fullscreen */}
          <button
            onClick={() => {
              const el = containerRef.current;
              if (el) {
                if (document.fullscreenElement) {
                  document.exitFullscreen();
                } else {
                  el.requestFullscreen();
                }
              }
            }}
            style={{
              background: "#475569",
              color: "#fff",
              border: "none",
              padding: "6px 12px",
              borderRadius: 6,
              cursor: "pointer",
              fontSize: 13,
            }}
          >
            ⛶ Toàn màn hình
          </button>

          {/* Close */}
          <button
            onClick={onClose}
            style={{
              background: "#ef4444",
              color: "#fff",
              border: "none",
              padding: "6px 16px",
              borderRadius: 6,
              cursor: "pointer",
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            ✕ Đóng
          </button>
        </div>
      </div>

      {/* Video area */}
      <div
        ref={containerRef}
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
          cursor: isControlEnabled ? "none" : "default",
          position: "relative",
        }}
        onMouseMove={handleMouseMove}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onDoubleClick={handleDblClick}
        onContextMenu={handleContextMenu}
        onWheel={handleWheel}
        tabIndex={0}
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          style={{
            maxWidth: "100%",
            maxHeight: "100%",
            objectFit: "contain",
            background: "#000",
          }}
        />

        {/* Custom cursor when controlling */}
        {isControlEnabled && (
          <div
            style={{
              position: "fixed",
              left: cursorPos.x - 4,
              top: cursorPos.y - 4,
              width: 8,
              height: 8,
              background: "#22c55e",
              borderRadius: "50%",
              border: "2px solid #fff",
              pointerEvents: "none",
              zIndex: 9999,
              boxShadow: "0 0 4px rgba(0,0,0,0.5)",
            }}
          />
        )}

        {/* Control mode indicator */}
        {isControlEnabled && (
          <div
            style={{
              position: "absolute",
              top: 8,
              left: "50%",
              transform: "translateX(-50%)",
              background: "rgba(34, 197, 94, 0.9)",
              color: "#fff",
              padding: "4px 12px",
              borderRadius: 4,
              fontSize: 12,
              fontWeight: 600,
              pointerEvents: "none",
            }}
          >
            🎮 Đang điều khiển — Nhấn ESC hoặc tắt nút để dừng
          </div>
        )}
      </div>

      {/* Status bar */}
      <div
        style={{
          padding: "6px 16px",
          background: "#1e293b",
          borderTop: "1px solid #334155",
          display: "flex",
          justifyContent: "space-between",
          fontSize: 12,
          color: "#64748b",
        }}
      >
        <span>
          {isControlEnabled
            ? "Chuột & bàn phím đang được chuyển tiếp đến máy trạm"
            : "Bật điều khiển để thao tác trên máy trạm"}
        </span>
        <span>WebRTC Connected</span>
      </div>
    </div>
  );
}

export default RemoteViewer;
