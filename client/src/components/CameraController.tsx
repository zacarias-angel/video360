import { useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { useSensors, SensorDebug } from "../hooks/useSensors";

interface CameraControllerProps {
  enabled: boolean;
  onSensorDebug?: (debug: SensorDebug) => void;
}

export function CameraController({ enabled, onSensorDebug }: CameraControllerProps) {
  const camera = useThree((s) => s.camera);
  const cameraRef = useRef(camera);
  cameraRef.current = camera;

  const onOrientationRef = useRef<
    (quat: [number, number, number, number]) => void
  >(() => {
    cameraRef.current?.quaternion.set(0, 0, 0, 1);
  });

  onOrientationRef.current = ([x, y, z, w]) => {
    cameraRef.current?.quaternion.set(x, y, z, w);
  };

  const { start, stop } = useSensors(onOrientationRef, onSensorDebug);

  useEffect(() => {
    if (enabled) {
      const cleanup = start();
      return cleanup;
    } else {
      stop();
    }
  }, [enabled, start, stop]);

  return null;
}
