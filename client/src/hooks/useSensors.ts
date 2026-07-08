import { useRef, useCallback, useState } from "react";
import * as THREE from "three";

export interface SensorDebug {
  listening: boolean;
  events: number;
  alpha: number | null;
  beta: number | null;
  gamma: number | null;
}

export function useSensors(
  onOrientationRef: React.MutableRefObject<
    (quat: [number, number, number, number]) => void
  >,
  onSensorDebug?: (debug: SensorDebug) => void
) {
  const targetQuat = useRef<[number, number, number, number]>([0, 0, 0, 1]);
  const currentQuat = useRef<[number, number, number, number]>([0, 0, 0, 1]);
  const rafId = useRef<number>(0);
  const started = useRef(false);
  const handlerRef = useRef<((e: DeviceOrientationEvent) => void) | null>(null);
  const eventCount = useRef(0);
  const lastAngles = useRef<{ a: number; b: number; g: number }>({
    a: 0,
    b: 0,
    g: 0,
  });

  const reportDebug = useCallback(() => {
    if (!onSensorDebug) return;
    onSensorDebug({
      listening: started.current,
      events: eventCount.current,
      alpha: lastAngles.current.a,
      beta: lastAngles.current.b,
      gamma: lastAngles.current.g,
    });
  }, [onSensorDebug]);

  const eulerToQuat = useCallback(
    (
      alpha: number,
      beta: number,
      gamma: number
    ): [number, number, number, number] => {
      const a = THREE.MathUtils.degToRad(alpha);
      const b = THREE.MathUtils.degToRad(beta);
      const g = THREE.MathUtils.degToRad(gamma);

      const euler = new THREE.Euler(b, a, -g, "YXZ");
      const q = new THREE.Quaternion().setFromEuler(euler);

      return [q.x, q.y, q.z, q.w];
    },
    []
  );

  const lerpQuat = useCallback(
    (
      out: [number, number, number, number],
      a: [number, number, number, number],
      b: [number, number, number, number],
      t: number
    ) => {
      const qa = new THREE.Quaternion(a[0], a[1], a[2], a[3]);
      const qb = new THREE.Quaternion(b[0], b[1], b[2], b[3]);
      qa.slerp(qb, t);
      out[0] = qa.x;
      out[1] = qa.y;
      out[2] = qa.z;
      out[3] = qa.w;
    },
    []
  );

  const debugTimer = useRef<ReturnType<typeof setInterval>>();

  const animate = useCallback(() => {
    lerpQuat(
      currentQuat.current,
      currentQuat.current,
      targetQuat.current,
      0.15
    );
    onOrientationRef.current(currentQuat.current);
    rafId.current = requestAnimationFrame(animate);
  }, [lerpQuat, onOrientationRef]);

  const start = useCallback(() => {
    if (started.current) return;
    started.current = true;
    eventCount.current = 0;

    const handler = (e: DeviceOrientationEvent) => {
      if (e.alpha !== null && e.beta !== null && e.gamma !== null) {
        eventCount.current++;
        lastAngles.current = { a: e.alpha, b: e.beta, g: e.gamma };
        targetQuat.current = eulerToQuat(e.alpha, e.beta, e.gamma);
      }
    };

    handlerRef.current = handler;
    window.addEventListener("deviceorientation", handler, true);

    debugTimer.current = setInterval(reportDebug, 500);
    reportDebug();

    currentQuat.current = [0, 0, 0, 1];
    targetQuat.current = [0, 0, 0, 1];
    rafId.current = requestAnimationFrame(animate);

    return () => {
      if (handlerRef.current) {
        window.removeEventListener("deviceorientation", handlerRef.current, true);
      }
      cancelAnimationFrame(rafId.current);
      if (debugTimer.current) clearInterval(debugTimer.current);
      started.current = false;
      onSensorDebug?.({ listening: false, events: eventCount.current, alpha: null, beta: null, gamma: null });
    };
  }, [animate, eulerToQuat, reportDebug, onSensorDebug]);

  const stop = useCallback(() => {
    if (!started.current) return;
    cancelAnimationFrame(rafId.current);
    if (handlerRef.current) {
      window.removeEventListener("deviceorientation", handlerRef.current, true);
    }
    if (debugTimer.current) clearInterval(debugTimer.current);
    started.current = false;
    onSensorDebug?.({ listening: false, events: eventCount.current, alpha: null, beta: null, gamma: null });
  }, [onSensorDebug]);

  return { start, stop };
}
