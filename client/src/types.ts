export interface WebRTCMessage {
  type: "join" | "joined" | "peer-joined" | "peer-left" | "offer" | "answer" | "ice-candidate";
  roomId?: string;
  clients?: number;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}
