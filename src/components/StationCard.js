import React from 'react';

export default function StationCard({ station, onView, onLock, onUnlock, onMessage, onShutdown, onRestart, isViewing }) {
  const statusColor = station.status === 'online' ? '#22c55e' : '#ef4444';

  return (
    <div style={{
      background: isViewing ? '#1e3a5f' : '#1e293b',
      border: isViewing ? '2px solid #3b82f6' : '1px solid #334155',
      borderRadius: 12,
      padding: 16,
      minWidth: 220,
      transition: 'all 0.2s',
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <div style={{
          width: 10, height: 10, borderRadius: '50%',
          background: statusColor,
          boxShadow: `0 0 6px ${statusColor}`,
        }} />
        <span style={{ fontWeight: 700, fontSize: 16, color: '#f1f5f9' }}>
          {station.stationId}
        </span>
      </div>

      {/* Info */}
      <div style={{ fontSize: 13, color: '#94a3b8', lineHeight: 1.8 }}>
        <div>IP: <span style={{ color: '#cbd5e1' }}>{station.stationIp}</span></div>
        <div>OS: <span style={{ color: '#cbd5e1' }}>{station.platform}</span></div>
        {station.screenInfo && (
          <div>
            Screen: <span style={{ color: '#cbd5e1' }}>
              {station.screenInfo.width}x{station.screenInfo.height}
            </span>
          </div>
        )}
        {station.totalMemory > 0 && (
          <div>RAM: <span style={{ color: '#cbd5e1' }}>{station.totalMemory} GB</span></div>
        )}
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
        <ActionButton
          onClick={() => onView(station)}
          color="#3b82f6"
          label={isViewing ? '🔴 Ngắt' : '🖥️ Xem'}
        />
        <ActionButton onClick={() => onLock(station)} color="#f59e0b" label="🔒 Khóa" />
        <ActionButton onClick={() => onUnlock(station)} color="#22c55e" label="🔓 Mở" />
        <ActionButton onClick={() => onMessage(station)} color="#8b5cf6" label="💬 Nhắn" />
        <ActionButton onClick={() => onRestart(station)} color="#f97316" label="🔄 Restart" />
        <ActionButton onClick={() => onShutdown(station)} color="#ef4444" label="⏻ Tắt" />
      </div>
    </div>
  );
}

function ActionButton({ onClick, color, label }) {
  return (
    <button
      onClick={onClick}
      style={{
        background: 'transparent',
        border: `1px solid ${color}`,
        color,
        padding: '4px 10px',
        borderRadius: 6,
        cursor: 'pointer',
        fontSize: 12,
        fontWeight: 600,
        transition: 'all 0.15s',
      }}
      onMouseEnter={(e) => {
        e.target.style.background = color;
        e.target.style.color = '#fff';
      }}
      onMouseLeave={(e) => {
        e.target.style.background = 'transparent';
        e.target.style.color = color;
      }}
    >
      {label}
    </button>
  );
}
