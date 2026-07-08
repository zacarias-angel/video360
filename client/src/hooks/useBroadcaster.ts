import { useRef, useCallback, useState } from "react";
import { WebRTCMessage } from "../types";
import { getRTCConfig } from "../utils/webrtc";

interface BroadcasterState {
  status: "idle" | "connecting" | "connected" | "error";
  error: string | null;
  peerCount: number;
  debug: string[];
  iceState: string;
}

export function useBroadcaster() {
  const [state, setState] = useState<BroadcasterState>({
    status: "idle",
    error: null,
    peerCount: 0,
    debug: [],
    iceState: "",
  });

  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const log = useCallback((msg: string) => {
    setState((s) => ({ ...s, debug: [...s.debug.slice(-9), msg] }));
  }, []);

  const cleanup = useCallback(() => {
    pcRef.current?.close();
    pcRef.current = null;
    wsRef.current?.close();
    wsRef.current = null;
    streamRef.current = null;
  }, []);

  const createAndSendOffer = useCallback(
    async (ws: WebSocket) => {
      if (!streamRef.current) return;

      const pc = new RTCPeerConnection(getRTCConfig());
      pcRef.current = pc;

      for (const track of streamRef.current.getTracks()) {
        pc.addTrack(track, streamRef.current);
      }
      log("Tracks agregados: " + streamRef.current.getTracks().length);

      pc.onicecandidate = (e) => {
        if (e.candidate && ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: "ice-candidate",
              candidate: e.candidate.toJSON(),
            } satisfies WebRTCMessage)
          );
        }
      };

      pc.oniceconnectionstatechange = () => {
        const s = pc.iceConnectionState;
        log("ICE: " + s);
        setState((prev) => ({ ...prev, iceState: s }));
        if (s === "failed" || s === "disconnected") {
          setState((prev) => ({
            ...prev,
            status: "error",
            error: "ICE " + s,
          }));
        }
      };

      pc.onicegatheringstatechange = () => {
        log("Gathering: " + pc.iceGatheringState);
      };

      pc.onconnectionstatechange = () => {
        log("PC: " + pc.connectionState);
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      log("Oferta creada, esperando candidates...");

      await new Promise<void>((resolve) => {
        if (pc.iceGatheringState === "complete") {
          resolve();
          return;
        }
        const timeout = setTimeout(() => {
          log("ICE gathering timeout (3s)");
          resolve();
        }, 3000);
        pc.onicegatheringstatechange = () => {
          if (pc.iceGatheringState === "complete") {
            clearTimeout(timeout);
            log("ICE gathering completo");
            resolve();
          }
        };
      });

      const sdp = pc.localDescription;
      if (!sdp) {
        log("Error: localDescription es null");
        return;
      }
      ws.send(
        JSON.stringify({
          type: "offer",
          sdp: sdp.toJSON(),
        } satisfies WebRTCMessage)
      );
      log("Oferta enviada con candidates completos");
    },
    [log]
  );

  const start = useCallback(
    async (serverUrl: string, roomId: string, mediaStream: MediaStream) => {
      cleanup();
      streamRef.current = mediaStream;
      setState({
        status: "connecting",
        error: null,
        peerCount: 0,
        debug: ["Conectando al signaling..."],
        iceState: "",
      });

      const ws = new WebSocket(serverUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        log("WS conectado, uniendo a room " + roomId);
        ws.send(
          JSON.stringify({ type: "join", roomId } satisfies WebRTCMessage)
        );
      };

      ws.onmessage = async (e) => {
        const msg: WebRTCMessage = JSON.parse(e.data);

        if (msg.type === "joined") {
          log("Unido al room, esperando viewers...");
          setState((s) => ({
            ...s,
            status: "connected",
            peerCount: msg.clients ?? 1,
          }));
          return;
        }

        if (msg.type === "peer-joined") {
          log("Viewer conectado, creando oferta...");
          await createAndSendOffer(ws);
          return;
        }

        if (msg.type === "answer" && msg.sdp && pcRef.current) {
          log("Answer recibido del viewer");
          await pcRef.current.setRemoteDescription(
            new RTCSessionDescription(msg.sdp)
          );
          return;
        }

        if (msg.type === "ice-candidate" && msg.candidate && pcRef.current) {
          await pcRef.current
            .addIceCandidate(new RTCIceCandidate(msg.candidate))
            .catch(() => {});
          return;
        }

        if (msg.type === "peer-left") {
          log("Viewer desconectado");
          setState((s) => ({
            ...s,
            peerCount: Math.max(0, s.peerCount - 1),
          }));
        }
      };

      ws.onerror = () => {
        log("Error WS");
        setState((s) => ({
          ...s,
          status: "error",
          error: "Error de conexion al signaling",
        }));
      };

      ws.onclose = () => {
        log("WS cerrado");
        cleanup();
        setState((s) =>
          s.status === "connected"
            ? { ...s, status: "error", error: "Signaling desconectado" }
            : s
        );
      };
    },
    [cleanup, log, createAndSendOffer]
  );

  const stop = useCallback(() => {
    cleanup();
    setState({
      status: "idle",
      error: null,
      peerCount: 0,
      debug: [],
      iceState: "",
    });
  }, [cleanup]);

  return { ...state, start, stop };
}
