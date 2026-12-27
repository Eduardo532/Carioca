import { describe, expect, it } from 'vitest';
import { ClientMessageSchema, HostMessageSchema, PROTOCOL_VERSION } from '../src/index.js';

describe('@carioca/protocol v1', () => {
  it('validates JOIN_ROOM and ROOM_WELCOME envelopes', () => {
    const join = ClientMessageSchema.parse({
      v: PROTOCOL_VERSION,
      type: 'JOIN_ROOM',
      roomCode: 'ABCD',
      playerName: 'Eduardo',
    });
    expect(join.type).toBe('JOIN_ROOM');

    const welcome = HostMessageSchema.parse({
      v: PROTOCOL_VERSION,
      type: 'ROOM_WELCOME',
      roomCode: 'ABCD',
      seatToken: '11111111-1111-4111-8111-111111111111',
      transport: 'WIFI_LAN',
    });
    expect(welcome.type).toBe('ROOM_WELCOME');
  });
});
