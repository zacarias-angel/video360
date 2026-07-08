export function getServerUrl(): string {
  return getWsUrl();
}

export function getWsUrl(): string {
  const loc = window.location;
  const protocol = loc.protocol === "https:" ? "wss:" : "ws:";
  const host = loc.host;
  return `${protocol}//${host}/ws`;
}

export function getApiUrl(): string {
  const loc = window.location;
  return `${loc.protocol}//${loc.host}`;
}

export function getRTCConfig(): RTCConfiguration {
  const host = window.location.hostname;
  const isLocal =
    host === "localhost" ||
    host === "127.0.0.1" ||
    host.startsWith("192.168.") ||
    host.startsWith("10.") ||
    host.startsWith("172.");

  const iceServers: RTCIceServer[] = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ];

  if (!isLocal) {
    iceServers.push({
      urls: [
        `turn:${host}:3478`,
        `turn:${host}:3478?transport=tcp`,
      ],
      username: "video360",
      credential: "unaClaveSegura123",
    });

    iceServers.push({
      urls: [
        `turns:${host}:5349`,
        `turns:${host}:5349?transport=tcp`,
      ],
      username: "video360",
      credential: "unaClaveSegura123",
    });
  }

  return { iceServers };
}
