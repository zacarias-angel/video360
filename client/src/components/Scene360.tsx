import { Canvas } from "@react-three/fiber";
import { XR, createXRStore } from "@react-three/xr";
import { VideoSphere } from "./VideoSphere";
import { CameraController } from "./CameraController";
import { SensorDebug } from "../hooks/useSensors";

interface Scene360Props {
  stream: MediaStream | null;
  fallbackUrl?: string;
  sensorsEnabled: boolean;
  onSensorDebug?: (debug: SensorDebug) => void;
}

const store = createXRStore();

export function VRButton() {
  return (
    <button
      onClick={() => store.enterVR()}
      style={{
        position: "absolute",
        bottom: 24,
        right: 24,
        zIndex: 10,
        padding: "12px 24px",
        borderRadius: 12,
        border: "none",
        background: "#6c5ce7",
        color: "#fff",
        fontSize: 14,
        fontWeight: 700,
        cursor: "pointer",
        fontFamily: "system-ui, sans-serif",
        boxShadow: "0 4px 16px rgba(108, 92, 231, 0.4)",
      }}
    >
      Enter VR
    </button>
  );
}

export function Scene360({
  stream,
  fallbackUrl,
  sensorsEnabled,
  onSensorDebug,
}: Scene360Props) {
  return (
    <div style={{ width: "100%", height: "100%", position: "relative" }}>
      <Canvas
        camera={{ fov: 100, near: 0.1, far: 500, position: [0, 0, 0] }}
      >
        <XR store={store}>
          <VideoSphere stream={stream} fallbackUrl={fallbackUrl} />
        </XR>
        <CameraController enabled={sensorsEnabled} onSensorDebug={onSensorDebug} />
      </Canvas>
      <VRButton />
    </div>
  );
}
