import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

interface SensorData {
  alpha: number;
  beta: number;
  gamma: number;
  absolute: boolean;
}

export function usePermission() {
  const [permission, setPermission] = useState<PermissionState | "prompt">(
    "prompt"
  );

  useEffect(() => {
    if (typeof DeviceOrientationEvent !== "undefined") {
      if (
        typeof (DeviceOrientationEvent as any).requestPermission === "function"
      ) {
        setPermission("prompt");
      } else {
        setPermission("granted");
      }
    } else {
      setPermission("denied");
    }
  }, []);

  const request = async () => {
    if (typeof (DeviceOrientationEvent as any).requestPermission === "function") {
      try {
        const state = await (DeviceOrientationEvent as any).requestPermission();
        setPermission(state as PermissionState);
        return state as PermissionState;
      } catch {
        setPermission("denied");
        return "denied";
      }
    }
    setPermission("granted");
    return "granted";
  };

  return { permission, request };
}
