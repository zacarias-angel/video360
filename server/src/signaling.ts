import { WebSocketServer, WebSocket } from "ws";

interface Room {
  clients: Set<WebSocket>;
}

const rooms = new Map<string, Room>();

function getOrCreateRoom(roomId: string): Room {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, { clients: new Set() });
  }
  return rooms.get(roomId)!;
}

function broadcast(room: Room, sender: WebSocket, data: object) {
  const msg = JSON.stringify(data);
  for (const client of room.clients) {
    if (client !== sender && client.readyState === WebSocket.OPEN) {
      client.send(msg);
    }
  }
}

export function setupSignaling(wss: WebSocketServer) {
  wss.on("connection", (ws) => {
    let currentRoom: Room | null = null;
    let currentRoomId: string | null = null;

    ws.on("message", (raw) => {
      let parsed: any;
      try {
        parsed = JSON.parse(raw.toString());
      } catch {
        return;
      }

      const { type } = parsed;

      if (type === "join") {
        const roomId = parsed.roomId as string;
        currentRoomId = roomId;
        currentRoom = getOrCreateRoom(roomId);
        currentRoom.clients.add(ws);

        ws.send(
          JSON.stringify({
            type: "joined",
            roomId,
            clients: currentRoom.clients.size,
          })
        );

        broadcast(currentRoom, ws, { type: "peer-joined" });
        return;
      }

      if (!currentRoom) return;

      if (
        type === "offer" ||
        type === "answer" ||
        type === "ice-candidate"
      ) {
        broadcast(currentRoom, ws, parsed);
      }
    });

    ws.on("close", () => {
      if (currentRoom) {
        currentRoom.clients.delete(ws);
        if (currentRoom.clients.size === 0) {
          if (currentRoomId) rooms.delete(currentRoomId);
        } else {
          broadcast(currentRoom, ws, { type: "peer-left" });
        }
      }
    });

    ws.on("error", () => {});
  });

  console.log("[signaling] WebSocket signaling ready");
}
