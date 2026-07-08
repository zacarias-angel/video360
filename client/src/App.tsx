import { useState, useCallback, useEffect } from "react";
import { usePermission } from "./hooks/usePermission";
import { useStream } from "./hooks/useStream";
import { SensorDebug } from "./hooks/useSensors";
import { PermissionsGate } from "./components/PermissionsGate";
import { Scene360 } from "./components/Scene360";
import { StreamPanel } from "./components/StreamPanel";
import { OverlayUI } from "./components/OverlayUI";
import { Broadcaster } from "./components/Broadcaster";

function useHash(): string {
  const [hash, setHash] = useState(() => window.location.hash.slice(1));

  useEffect(() => {
    const handler = () => setHash(window.location.hash.slice(1));
    window.addEventListener("hashchange", handler);
    return () => window.removeEventListener("hashchange", handler);
  }, []);

  return hash;
}

export default function App() {
  const hash = useHash();

  if (hash === "broadcast") {
    return <Broadcaster />;
  }

  return <Viewer />;
}

function Viewer() {
  const { permission, request } = usePermission();
  const streamHook = useStream();
  const [sensorsEnabled, setSensorsEnabled] = useState(false);
  const [showGate, setShowGate] = useState(true);
  const [sensorAvailable, setSensorAvailable] = useState(false);
  const [sensorDebug, setSensorDebug] = useState<SensorDebug>({
    listening: false,
    events: 0,
    alpha: null,
    beta: null,
    gamma: null,
  });

  useEffect(() => {
    let count = 0;
    const handler = (e: DeviceOrientationEvent) => {
      if (e.alpha !== null) {
        count++;
        if (count >= 3) {
          setSensorAvailable(true);
        }
      }
    };
    window.addEventListener("deviceorientation", handler, true);
    const timer = setTimeout(() => {
      window.removeEventListener("deviceorientation", handler, true);
    }, 3000);
    return () => {
      window.removeEventListener("deviceorientation", handler, true);
      clearTimeout(timer);
    };
  }, []);

  const dismissGate = useCallback((enableSensors: boolean) => {
    setShowGate(false);
    setSensorsEnabled(enableSensors);
  }, []);

  const handleGranted = useCallback(async () => {
    const state = await request();
    dismissGate(state === "granted");
  }, [request, dismissGate]);

  const handleSkip = useCallback(() => {
    dismissGate(false);
  }, [dismissGate]);

  useEffect(() => {
    if (permission === "granted") {
      dismissGate(true);
    } else if (permission === "denied") {
      dismissGate(false);
    }
  }, [permission, dismissGate]);

  return (
    <>
      {showGate && (
        <PermissionsGate onGranted={handleGranted} onSkip={handleSkip} />
      )}

      <Scene360
        stream={streamHook.videoStream}
        sensorsEnabled={sensorsEnabled}
        onSensorDebug={setSensorDebug}
      />

      <StreamPanel
        status={streamHook.status}
        error={streamHook.error}
        debug={streamHook.debug}
        iceState={streamHook.iceState}
        sensorDebug={sensorDebug}
        sensorsEnabled={sensorsEnabled}
        sensorAvailable={sensorAvailable}
        onConnect={streamHook.connect}
        onDisconnect={streamHook.disconnect}
      />

      <a
        href="#broadcast"
        style={{
          position: "absolute",
          bottom: 16,
          left: 16,
          zIndex: 10,
          color: "#6c5ce7",
          fontSize: 12,
          fontFamily: "system-ui, sans-serif",
          textDecoration: "none",
          background: "rgba(0,0,0,0.6)",
          padding: "6px 12px",
          borderRadius: 8,
        }}
      >
        Broadcaster
      </a>

      <OverlayUI />
    </>
  );
}
