import { useState, useRef, useEffect, useCallback } from "react";
import { useBroadcaster } from "../hooks/useBroadcaster";
import { getServerUrl } from "../utils/webrtc";

type SourceType = "file" | "url" | "camera" | null;

export function Broadcaster() {
  const broadcaster = useBroadcaster();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const previewRef = useRef<HTMLVideoElement>(null);

  const [serverUrl, setServerUrl] = useState(getServerUrl());
  const [roomId, setRoomId] = useState("room-360");
  const [videoUrl, setVideoUrl] = useState("");
  const [sourceType, setSourceType] = useState<SourceType>(null);
  const [sourceName, setSourceName] = useState("");
  const [stream, setStream] = useState<MediaStream | null>(null);

  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [selectedCamera, setSelectedCamera] = useState("");
  const [cameraLoading, setCameraLoading] = useState(false);
  const [scanningDevices, setScanningDevices] = useState(false);

  const isStreaming = broadcaster.status === "connected";
  const isConnecting = broadcaster.status === "connecting";

  useEffect(() => {
    return () => {
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.src = "";
        videoRef.current.srcObject = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!stream || sourceType !== "camera" || !previewRef.current) return;
    previewRef.current.srcObject = stream;
    previewRef.current.play().catch(() => {});
  }, [stream, sourceType]);

  const scanCameras = useCallback(async () => {
    setScanningDevices(true);
    let permStream: MediaStream | null = null;

    try {
      permStream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false,
      });
    } catch (err: any) {
      console.warn("Permiso de cámara denegado o sin cámara:", err.message);
    }

    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter((d) => d.kind === "videoinput");
      setCameras(cams);
      if (!selectedCamera && cams.length > 0) {
        setSelectedCamera(cams[0].deviceId);
      }
    } catch {
      setCameras([]);
    }

    if (permStream) {
      permStream.getTracks().forEach((t) => t.stop());
    }
    setScanningDevices(false);
  }, [selectedCamera]);

  useEffect(() => {
    if (sourceType !== "camera") return;
    scanCameras();
  }, [sourceType]);

  const streamRef = useRef<MediaStream | null>(null);

  const stopPrevStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.src = "";
      videoRef.current.srcObject = null;
    }
    if (previewRef.current) {
      previewRef.current.srcObject = null;
    }
    setStream(null);
  }, []);

  const startStreaming = useCallback(() => {
    if (!stream) return;
    broadcaster.start(serverUrl, roomId, stream);
  }, [broadcaster, serverUrl, roomId, stream]);

  const handleFile = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    stopPrevStream();
    const url = URL.createObjectURL(file);
    setSourceName(file.name);
    setSourceType("file");

    const video = document.createElement("video");
    video.src = url;
    video.loop = true;
    video.muted = true;
    video.playsInline = true;
    videoRef.current = video;

    video.onloadedmetadata = () => {
      video.play().catch(() => {});
      const s = (video as HTMLVideoElement & { captureStream(fps?: number): MediaStream }).captureStream(30);
      s.getVideoTracks()[0]!.addEventListener("ended", () => video.play().catch(() => {}));
      streamRef.current = s;
      setStream(s);
    };
  }, [stopPrevStream]);

  const handleUrl = useCallback(() => {
    if (!videoUrl) return;

    stopPrevStream();
    setSourceName(videoUrl);
    setSourceType("url");

    const video = document.createElement("video");
    video.src = videoUrl;
    video.loop = true;
    video.muted = true;
    video.playsInline = true;
    videoRef.current = video;

    video.onloadedmetadata = () => {
      video.play().catch(() => {});
      const s = (video as HTMLVideoElement & { captureStream(fps?: number): MediaStream }).captureStream(30);
      s.getVideoTracks()[0]!.addEventListener("ended", () => video.play().catch(() => {}));
      streamRef.current = s;
      setStream(s);
    };
  }, [videoUrl, stopPrevStream]);

  const startCamera = useCallback(async () => {
    if (!selectedCamera) return;
    stopPrevStream();
    setCameraLoading(true);

    let s: MediaStream | null = null;
    let workedConstraint = "";

    const constraintsToTry = [
      { label: "1440x720@30", video: { deviceId: { exact: selectedCamera }, width: 1440, height: 720, frameRate: 30 }, audio: false },
      { label: "1920x960@30", video: { deviceId: { exact: selectedCamera }, width: 1920, height: 960, frameRate: 30 }, audio: false },
      { label: "1920x1080@30", video: { deviceId: { exact: selectedCamera }, width: 1920, height: 1080, frameRate: 30 }, audio: false },
      { label: "1280x720@30", video: { deviceId: { exact: selectedCamera }, width: 1280, height: 720, frameRate: 30 }, audio: false },
      { label: "640x480@30", video: { deviceId: { exact: selectedCamera }, width: 640, height: 480, frameRate: 30 }, audio: false },
      { label: "sin constraints", video: { deviceId: { exact: selectedCamera } }, audio: false },
    ];

    for (const c of constraintsToTry) {
      try {
        s = await navigator.mediaDevices.getUserMedia(c);
        workedConstraint = c.label;
        break;
      } catch {
        continue;
      }
    }

    if (!s) {
      alert("No se pudo acceder a la camara SP360.\n\nProba:\n1. Desconectar y reconectar el USB\n2. Mantener presionado el boton de grabacion al conectar\n3. Instalar drivers Pixpro");
      setCameraLoading(false);
      return;
    }

    const track = s.getVideoTracks()[0];
    const settings = track?.getSettings();
    const capabilities = track?.getCapabilities?.() ?? {};

    console.log("=== SP360 DEBUG ===");
    console.log("Constraint usado:", workedConstraint);
    console.log("Track label:", track?.label);
    console.log("Track enabled:", track?.enabled);
    console.log("Track muted:", track?.muted);
    console.log("Track readyState:", track?.readyState);
    console.log("Settings:", JSON.stringify(settings, null, 2));
    console.log("Capabilities:", JSON.stringify(capabilities, null, 2));
    console.log("Stream active:", s.active);
    console.log("Tracks count:", s.getTracks().length);
    console.log("==================");

    setStream(s);
    streamRef.current = s;
    setSourceType("camera");
    setSourceName(
      cameras.find((c) => c.deviceId === selectedCamera)?.label ||
        `SP360 (${settings?.width ?? "?"}x${settings?.height ?? "?"})`
    );

    setCameraLoading(false);
  }, [selectedCamera, cameras, stopPrevStream]);

  const handleStop = useCallback(() => {
    broadcaster.stop();
    stopPrevStream();
    setSourceType(null);
    setSourceName("");
  }, [broadcaster, stopPrevStream]);

  return (
    <div style={pageStyle}>
      <div style={cardStyle}>
        <h1 style={{ margin: "0 0 4px 0", fontSize: 24, color: "#fff" }}>
          Broadcaster 360
        </h1>
        <p style={{ color: "#888", fontSize: 13, marginBottom: 20 }}>
          Emití video 360° en vivo a los viewers en la misma red
        </p>

        <label style={labelStyle}>
          Signaling Server
          <input
            style={inputStyle}
            value={serverUrl}
            onChange={(e) => setServerUrl(e.target.value)}
            disabled={isStreaming}
          />
        </label>

        <label style={labelStyle}>
          Room ID
          <input
            style={inputStyle}
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            disabled={isStreaming}
          />
        </label>

        <div style={{ marginBottom: 12 }}>
          <p style={{ color: "#ccc", fontSize: 12, marginBottom: 6 }}>
            Fuente de video:
          </p>

          <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
            <button
              onClick={() => { stopPrevStream(); setSourceType("camera"); }}
              disabled={isStreaming}
              style={{
                ...tabStyle,
                background: sourceType === "camera" ? "#2ecc71" : "#2a2a2a",
              }}
            >
              Cámara en vivo
            </button>
            <button
              onClick={() => { stopPrevStream(); setSourceType("file"); }}
              disabled={isStreaming}
              style={{
                ...tabStyle,
                background: sourceType === "file" ? "#2ecc71" : "#2a2a2a",
              }}
            >
              Archivo
            </button>
            <button
              onClick={() => { stopPrevStream(); setSourceType("url"); }}
              disabled={isStreaming}
              style={{
                ...tabStyle,
                background: sourceType === "url" ? "#2ecc71" : "#2a2a2a",
              }}
            >
              URL
            </button>
          </div>

          {sourceType === "camera" && (
            <div>
              {cameras.length === 0 && !scanningDevices && (
                <div>
                  <p style={{ color: "#e67e22", fontSize: 12, marginBottom: 8 }}>
                    No se detectaron cámaras.
                  </p>
                  <p style={{ color: "#888", fontSize: 11, marginBottom: 8 }}>
                    Para la SP360: mantené presionado el botón de grabación al
                    conectar USB (modo PC Camera). Instalá drivers Pixpro si no aparece.
                  </p>
                </div>
              )}
              {scanningDevices && (
                <p style={{ color: "#888", fontSize: 12, marginBottom: 8 }}>
                  Escaneando dispositivos...
                </p>
              )}
              {cameras.length > 0 && (
                <select
                  value={selectedCamera}
                  onChange={(e) => setSelectedCamera(e.target.value)}
                  disabled={isStreaming}
                  style={selectStyle}
                >
                  {cameras.map((c) => (
                    <option key={c.deviceId} value={c.deviceId}>
                      {c.label || `Cámara ${c.deviceId.slice(0, 8)}`}
                    </option>
                  ))}
                </select>
              )}
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <button
                  onClick={scanCameras}
                  disabled={isStreaming || scanningDevices}
                  style={{
                    ...buttonStyle,
                    flex: 1,
                    background: "#555",
                    opacity: isStreaming || scanningDevices ? 0.5 : 1,
                    fontSize: 12,
                  }}
                >
                  {scanningDevices ? "Escaneando..." : "Buscar cámaras"}
                </button>
                {cameras.length > 0 && (
                  <button
                    onClick={startCamera}
                    disabled={isStreaming || !selectedCamera || cameraLoading}
                    style={{
                      ...buttonStyle,
                      flex: 1,
                      background: "#3498db",
                      opacity:
                        isStreaming || !selectedCamera || cameraLoading ? 0.5 : 1,
                      fontSize: 12,
                    }}
                  >
                    {cameraLoading
                      ? "Iniciando..."
                      : stream && sourceType === "camera"
                      ? "Cámara activa"
                      : "Activar cámara"}
                  </button>
                )}
              </div>
            </div>
          )}

          {sourceType === "file" && (
            <label style={fileLabelStyle}>
              <input
                type="file"
                accept="video/*"
                onChange={handleFile}
                disabled={isStreaming}
                style={{ display: "none" }}
              />
              Seleccionar archivo
            </label>
          )}

          {sourceType === "url" && (
            <div style={{ display: "flex", gap: 8 }}>
              <input
                style={{ ...inputStyle, flex: 1 }}
                placeholder="URL del video 360..."
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                disabled={isStreaming}
              />
              <button
                onClick={handleUrl}
                disabled={isStreaming || !videoUrl}
                style={{
                  ...buttonStyle,
                  padding: "8px 16px",
                  fontSize: 13,
                  opacity: isStreaming || !videoUrl ? 0.5 : 1,
                }}
              >
                Cargar
              </button>
            </div>
          )}

          {sourceName && (
            <p style={{ color: "#2ecc71", fontSize: 12, marginTop: 8 }}>
              {sourceName}
            </p>
          )}

          {sourceType === "camera" && stream && (
            <video
              ref={previewRef}
              autoPlay
              muted
              playsInline
              style={{
                width: "100%",
                borderRadius: 8,
                marginTop: 8,
                background: "#000",
                maxHeight: 160,
                objectFit: "contain",
              }}
            />
          )}
        </div>

        <button
          onClick={isStreaming ? handleStop : startStreaming}
          disabled={isConnecting || !stream}
          style={{
            ...buttonStyle,
            width: "100%",
            background: isStreaming ? "#e74c3c" : "#2ecc71",
            opacity: isConnecting || (!stream && !isStreaming) ? 0.5 : 1,
          }}
        >
          {isConnecting
            ? "Iniciando..."
            : isStreaming
            ? "Detener streaming"
            : stream
            ? "Iniciar streaming"
            : "Primero seleccioná una fuente"}
        </button>

        {broadcaster.error && (
          <p style={{ color: "#e74c3c", fontSize: 12, marginTop: 8 }}>
            {broadcaster.error}
          </p>
        )}

        {broadcaster.iceState && (
          <p style={{ color: "#aaa", fontSize: 11, marginTop: 6, marginBottom: 0 }}>
            ICE: {broadcaster.iceState}
          </p>
        )}

        {broadcaster.debug.length > 0 && (
          <div
            style={{
              marginTop: 8,
              padding: "6px 8px",
              background: "rgba(0,0,0,0.3)",
              borderRadius: 6,
              maxHeight: 120,
              overflowY: "auto",
            }}
          >
            {broadcaster.debug.map((line, i) => (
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

        {isStreaming && (
          <p style={{ color: "#2ecc71", fontSize: 12, marginTop: 8 }}>
            Transmitiendo • Peers: {broadcaster.peerCount}
          </p>
        )}

        <a
          href="/"
          style={{
            display: "block",
            color: "#6c5ce7",
            fontSize: 13,
            marginTop: 16,
            textDecoration: "none",
          }}
        >
          ← Ir al viewer 360°
        </a>
      </div>
    </div>
  );
}

const pageStyle: React.CSSProperties = {
  width: "100%",
  height: "100%",
  minHeight: "100vh",
  background: "#111",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontFamily: "system-ui, sans-serif",
  padding: 20,
  boxSizing: "border-box",
  overflow: "auto",
};

const cardStyle: React.CSSProperties = {
  background: "#1a1a1a",
  borderRadius: 16,
  padding: "32px 28px",
  maxWidth: 420,
  width: "100%",
};

const labelStyle: React.CSSProperties = {
  display: "block",
  color: "#ccc",
  fontSize: 12,
  marginBottom: 10,
};

const inputStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  marginTop: 4,
  padding: "8px 10px",
  borderRadius: 6,
  border: "1px solid #333",
  background: "#0a0a0a",
  color: "#fff",
  fontSize: 13,
  outline: "none",
  boxSizing: "border-box",
};

const selectStyle: React.CSSProperties = {
  width: "100%",
  padding: "8px 10px",
  borderRadius: 6,
  border: "1px solid #333",
  background: "#0a0a0a",
  color: "#fff",
  fontSize: 13,
  outline: "none",
  marginBottom: 4,
};

const tabStyle: React.CSSProperties = {
  flex: 1,
  padding: "8px 4px",
  border: "none",
  borderRadius: 6,
  color: "#fff",
  fontSize: 12,
  fontWeight: 600,
  cursor: "pointer",
};

const fileLabelStyle: React.CSSProperties = {
  display: "inline-block",
  padding: "8px 16px",
  borderRadius: 6,
  background: "#333",
  color: "#fff",
  fontSize: 13,
  cursor: "pointer",
};

const buttonStyle: React.CSSProperties = {
  padding: "12px",
  border: "none",
  borderRadius: 8,
  color: "#fff",
  fontWeight: 600,
  fontSize: 14,
  cursor: "pointer",
};
