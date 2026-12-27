import { z } from 'zod';

export const PROTOCOL_VERSION = 1 as const;

export const TransportKindSchema = z.enum([
  'WIFI_LAN',
  'BLUETOOTH_NEARBY',
  'BLUETOOTH_RFCOMM',
]);
export type TransportKind = z.infer<typeof TransportKindSchema>;

export const ClientMessageSchema = z.discriminatedUnion('type', [
  z.object({
    v: z.literal(PROTOCOL_VERSION),
    type: z.literal('JOIN_ROOM'),
    roomCode: z.string().length(4),
    playerName: z.string().min(1).max(24),
    seatToken: z.string().uuid().optional(),
  }),
  z.object({
    v: z.literal(PROTOCOL_VERSION),
    type: z.literal('PING'),
    sentAtMs: z.number().int().nonnegative(),
  }),
  z.object({
    v: z.literal(PROTOCOL_VERSION),
    type: z.literal('QUICK_REACTION'),
    reactionId: z.string().min(1).max(32),
  }),
]);
export type ClientMessage = z.infer<typeof ClientMessageSchema>;

export const HostMessageSchema = z.discriminatedUnion('type', [
  z.object({
    v: z.literal(PROTOCOL_VERSION),
    type: z.literal('ROOM_WELCOME'),
    roomCode: z.string().length(4),
    seatToken: z.string().uuid(),
    transport: TransportKindSchema,
  }),
  z.object({
    v: z.literal(PROTOCOL_VERSION),
    type: z.literal('PONG'),
    sentAtMs: z.number().int().nonnegative(),
  }),
  z.object({
    v: z.literal(PROTOCOL_VERSION),
    type: z.literal('ERROR'),
    code: z.string().min(1),
    message: z.string().min(1),
  }),
]);
export type HostMessage = z.infer<typeof HostMessageSchema>;

/**
 * Interfaz agnóstica de transporte local:
 * - Etapa 1 (Web): implementación sobre WebSocket LAN.
 * - Etapa 2 (Kotlin): implementación sobre Google Nearby Connections (Bluetooth/Wi-Fi Direct) y Ktor LAN/NSD.
 */
export interface LocalGameTransport {
  readonly kind: TransportKind;
  connect(endpoint: string): Promise<void>;
  disconnect(): Promise<void>;
  send(message: ClientMessage): void;
  onMessage(handler: (message: HostMessage) => void): () => void;
}
