import os from 'node:os';
import { WebSocketServer } from 'ws';
import { ClientMessageSchema, PROTOCOL_VERSION, type HostMessage } from '@carioca/protocol';

const PORT = Number(process.env.CARIOCA_LAN_PORT ?? 8787);

export function getLocalLanAddresses(): string[] {
  const interfaces = os.networkInterfaces();
  const addresses: string[] = [];
  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === 'IPv4' && !entry.internal) {
        addresses.push(entry.address);
      }
    }
  }
  return addresses;
}

export function startLanHost(port = PORT): WebSocketServer {
  const wss = new WebSocketServer({ port, host: '0.0.0.0' });

  wss.on('connection', (socket) => {
    socket.on('message', (raw) => {
      try {
        const parsed = ClientMessageSchema.parse(JSON.parse(raw.toString()));
        if (parsed.type === 'PING') {
          const pong: HostMessage = {
            v: PROTOCOL_VERSION,
            type: 'PONG',
            sentAtMs: parsed.sentAtMs,
          };
          socket.send(JSON.stringify(pong));
        }
      } catch {
        const err: HostMessage = {
          v: PROTOCOL_VERSION,
          type: 'ERROR',
          code: 'INVALID_MESSAGE',
          message: 'Mensaje JSON inválido para protocolo v1.',
        };
        socket.send(JSON.stringify(err));
      }
    });
  });

  const ips = getLocalLanAddresses();
  const displayIp = ips[0] ?? 'localhost';
  console.log(`Carioca LAN Host activo en ws://${displayIp}:${port}`);
  return wss;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startLanHost();
}
