// Messages between browser and game server (JSON over WebSocket).

export interface PlayerState {
  id: string;
  name: string;
  color: number;
  x: number;
  y: number;
  z: number;
  ry: number;     // facing
  moving: boolean;
  level?: number;
}

export type ClientMsg =
  | { t: 'join'; name: string; color: number; level: number }
  | { t: 'level'; level: number }
  | { t: 'move'; x: number; y: number; z: number; ry: number; moving: boolean }
  | { t: 'conquer'; kingdom: string }
  | { t: 'chat'; text: string };

export type ServerMsg =
  | { t: 'welcome'; id: string; owners: Record<string, string>; ownerNames: Record<string, string> }
  | { t: 'players'; players: PlayerState[] }
  | { t: 'owners'; owners: Record<string, string>; ownerNames: Record<string, string> }
  | { t: 'chat'; from: string; text: string }
  | { t: 'leave'; id: string };
