import { useRef, useCallback, useState } from "react";
import { WebRTCMessage } from "../types";
import { getRTCConfig } from "../utils/webrtc";

interface StreamState {
  status: "idle" | "connecting" | "connected" | "error";
  videoStream: MediaStream | null;
  error: string | null;
  debug: string[];
  iceState: string;
}

export function useStream() {
  const [state, setState] = useState<StreamState>({
    status: "idle",
    videoStream: null,
    error: null,
    debug: [],
    iceState: "",
  });

  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const pendingCandidates = useRef<RTCIceCandidateInit[]>([]);

  const log = useCallback((msg: string) => {
    setState((s) => ({ ...s, debug: [...s.debug.slice(-9), msg] }));
  }, []);

  const cleanup = useCallback(() => {
    pcRef.current?.close();
    pcRef.current = null;
    wsRef.current?.close();
    wsRef.current = null;
    pendingCandidates.current = [];
  }, []);

  const connect = useCallback(
    (serverUrl: string, roomId: string) => {
      cleanup();
      setState({
        status: "connecting",
        videoStream: null,
        error: null,
        debug: ["Conectando al signaling..."],
        iceState: "",
      });

      const pc = new RTCPeerConnection(getRTCConfig());
      pcRef.current = pc;

      pc.ontrack = (e) => {
        if (e.streams.length > 0) {
          log("Video recibido!");
          setState((s) => ({ ...s, status: "connected", videoStream: e.streams[0] }));
        }
      };

      pc.onicecandidate = (e) => {
        if (e.candidate && wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(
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
          setState((prev) => ({ ...prev, status: "error", error: "ICE " + s }));
        }
        if (s === "connected" || s === "completed") {
          log("Conexion P2P establecida");
        }
      };

      pc.onconnectionstatechange = () => {
        log("PC: " + pc.connectionState);
      };

      pc.onsignalingstatechange = () => {
        log("Signaling: " + pc.signalingState);
      };

      pc.onicegatheringstatechange = () => {
        log("Gathering: " + pc.iceGatheringState);
      };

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
          log("Unido al room, esperando broadcaster...");
          return;
        }

        if (msg.type === "offer" && msg.sdp) {
          log("Oferta recibida del broadcaster");
          if (!pcRef.current) return;
          try {
            pcRef.current.addTransceiver("video", { direction: "recvonly" });
            await pcRef.current.setRemoteDescription(
              new RTCSessionDescription(msg.sdp)
            );
            const answer = await pcRef.current.createAnswer();
            await pcRef.current.setLocalDescription(answer);
            ws.send(
              JSON.stringify({
                type: "answer",
                sdp: answer,
              } satisfies WebRTCMessage)
            );
            log("Answer enviado");
            for (const c of pendingCandidates.current) {
              await pcRef.current.addIceCandidate(new RTCIceCandidate(c));
            }
            pendingCandidates.current = [];
          } catch (err: any) {
            log("Error SDP: " + err.message);
            setState((s) => ({ ...s, status: "error", error: err.message }));
          }
          return;
        }

        if (msg.type === "ice-candidate" && msg.candidate) {
          if (pcRef.current?.remoteDescription) {
            await pcRef.current
              .addIceCandidate(new RTCIceCandidate(msg.candidate))
              .catch(() => {});
          } else {
            pendingCandidates.current.push(msg.candidate);
          }
          return;
        }

        if (msg.type === "peer-left") {
          log("Broadcaster se fue");
          setState((s) => ({
            ...s,
            status: "error",
            error: "Emisor desconectado",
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
    [cleanup, log]
  );

  const disconnect = useCallback(() => {
    cleanup();
    setState({
      status: "idle",
      videoStream: null,
      error: null,
      debug: [],
      iceState: "",
    });
  }, [cleanup]);

  return { ...state, connect, disconnect };
}
