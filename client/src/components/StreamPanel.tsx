import { useState } from "react";
import { getWsUrl } from "../utils/webrtc";
import { SensorDebug } from "../hooks/useSensors";

interface StreamPanelProps {
  status: string;
  error: string | null;
  debug: string[];
  iceState: string;
  sensorDebug: SensorDebug;
  sensorsEnabled: boolean;
  sensorAvailable: boolean;
  onConnect: (serverUrl: string, roomId: string) => void;
  onDisconnect: () => void;
}

export function StreamPanel({
  status,
  error,
  debug,
  iceState,
  sensorDebug,
  sensorsEnabled,
  sensorAvailable,
  onConnect,
  onDisconnect,
}: StreamPanelProps) {
  const [serverUrl, setServerUrl] = useState(getWsUrl());
  const [roomId, setRoomId] = useState("room-360");
  const [showDebug, setShowDebug] = useState(true);

  const isConnected = status === "connected";
  const isConnecting = status === "connecting";

  const statusColor =
    status === "connected"
      ? "#2ecc71"
      : status === "connecting"
      ? "#f39c12"
      : status === "error"
      ? "#e74c3c"
      : "#888";

  return (
    <div style={panelStyle}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: statusColor,
              display: "inline-block",
            }}
          />
          <span style={{ fontSize: 14, color: "#fff", fontWeight: 600 }}>
            {status.toUpperCase()}
          </span>
        </div>
        <button
          onClick={() => setShowDebug(!showDebug)}
          style={{
            background: "none",
            border: "none",
            color: "#888",
            fontSize: 11,
            cursor: "pointer",
          }}
        >
          {showDebug ? "ocultar" : "debug"}
        </button>
      </div>

      {error && (
        <p style={{ color: "#e74c3c", fontSize: 11, marginBottom: 6 }}>
          {error}
        </p>
      )}

      {!isConnected && (
        <>
          <label style={labelStyle}>
            Signaling
            <input
              style={inputStyle}
              value={serverUrl}
              onChange={(e) => setServerUrl(e.target.value)}
              placeholder="ws://IP:3000/ws"
            />
          </label>
          <label style={labelStyle}>
            Room
            <input
              style={inputStyle}
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              placeholder="room-360"
            />
          </label>
        </>
      )}

      <button
        onClick={() =>
          isConnected ? onDisconnect() : onConnect(serverUrl, roomId)
        }
        disabled={isConnecting}
        style={{
          ...buttonStyle,
          background: isConnected ? "#e74c3c" : "#2ecc71",
        }}
      >
        {isConnecting
          ? "Conectando..."
          : isConnected
          ? "Desconectar"
          : "Conectar"}
      </button>

      {iceState && (
        <p style={{ color: "#aaa", fontSize: 10, marginTop: 6, marginBottom: 0 }}>
          ICE: {iceState}
        </p>
      )}

      {showDebug && debug.length > 0 && (
        <div
          style={{
            marginTop: 8,
            padding: "6px 8px",
            background: "rgba(0,0,0,0.4)",
            borderRadius: 6,
            maxHeight: 140,
            overflowY: "auto",
          }}
        >
          {debug.map((line, i) => (
            <p
              key={i}
              style={{
                color: "#888",
                fontSize: 10,
                margin: 0,
                lineHeight: 1.6,
                fontFamily: "monospace",
                wordBreak: "break-all",
              }}
            >
              {line}
            </p>
          ))}
        </div>
      )}

      {sensorDebug.listening && (
        <div
          style={{
            marginTop: 8,
            padding: "6px 8px",
            background: "rgba(76,175,80,0.15)",
            borderRadius: 6,
            border: "1px solid rgba(76,175,80,0.3)",
          }}
        >
          <p style={{ color: "#4caf50", fontSize: 10, margin: 0, fontWeight: 600 }}>
            Giroscopio: {sensorDebug.events > 0 ? `${sensorDebug.events} eventos` : "escuchando..."}
          </p>
          {sensorDebug.alpha !== null && (
            <p style={{ color: "#888", fontSize: 10, margin: "2px 0 0 0", fontFamily: "monospace" }}>
              a:{sensorDebug.alpha.toFixed(1)} b:{sensorDebug.beta?.toFixed(1)} g:{sensorDebug.gamma?.toFixed(1)}
            </p>
          )}
        </div>
      )}

      {!sensorAvailable && !sensorDebug.listening && (
        <div
          style={{
            marginTop: 8,
            padding: "6px 8px",
            background: "rgba(244,67,54,0.15)",
            borderRadius: 6,
            border: "1px solid rgba(244,67,54,0.3)",
          }}
        >
          <p style={{ color: "#f44336", fontSize: 10, margin: 0, fontWeight: 600 }}>
            Sensores no funcionan
          </p>
          <p style={{ color: "#888", fontSize: 10, margin: "2px 0 0 0" }}>
            Proba con HTTPS o cambiá de navegador
          </p>
        </div>
      )}

      {sensorAvailable && !sensorDebug.listening && !sensorsEnabled && (
        <div
          style={{
            marginTop: 8,
            padding: "6px 8px",
            background: "rgba(255,193,7,0.15)",
            borderRadius: 6,
            border: "1px solid rgba(255,193,7,0.3)",
          }}
        >
          <p style={{ color: "#ffc107", fontSize: 10, margin: 0, fontWeight: 600 }}>
            Sensores detectados pero no activados
          </p>
          <p style={{ color: "#888", fontSize: 10, margin: "2px 0 0 0" }}>
            Recarga la pagina y toca "Activar sensores"
          </p>
        </div>
      )}
    </div>
  );
}

const panelStyle: React.CSSProperties = {
  position: "absolute",
  top: 16,
  left: 16,
  background: "rgba(0,0,0,0.8)",
  padding: "12px 16px",
  borderRadius: 12,
  minWidth: 240,
  maxWidth: 300,
  zIndex: 10,
  fontFamily: "system-ui, sans-serif",
  backdropFilter: "blur(8px)",
};

const labelStyle: React.CSSProperties = {
  display: "block",
  color: "#ccc",
  fontSize: 11,
  marginBottom: 6,
};

const inputStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  marginTop: 2,
  padding: "6px 8px",
  borderRadius: 6,
  border: "1px solid #444",
  background: "#1a1a1a",
  color: "#fff",
  fontSize: 12,
  outline: "none",
  boxSizing: "border-box",
};

const buttonStyle: React.CSSProperties = {
  width: "100%",
  padding: "8px",
  border: "none",
  borderRadius: 8,
  color: "#fff",
  fontWeight: 600,
  fontSize: 13,
  cursor: "pointer",
  marginTop: 4,
};
