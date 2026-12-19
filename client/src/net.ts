// Connection to the game server. If it isn't running, the game works offline
// and keeps conquests in this browser instead.
import type { ClientMsg, ServerMsg } from '../../shared/protocol';

export class Net {
  ws: WebSocket | null = null;
  id: string | null = null;
  online = false;
  constructor(private onMsg: (m: ServerMsg) => void, private onStatus: (online: boolean) => void) {}

  connect(name: string, color: number, level = 1) {
    const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
    try { this.ws = new WebSocket(url); } catch { this.onStatus(false); return; }
    this.ws.onopen = () => { this.online = true; this.onStatus(true); this.send({ t: 'join', name, color, level }); };
    this.ws.onmessage = (e) => {
      const m = JSON.parse(e.data) as ServerMsg;
      if (m.t === 'welcome') this.id = m.id;
      this.onMsg(m);
    };
    this.ws.onclose = () => {
      const was = this.online;
      this.online = false;
      this.onStatus(false);
      if (was) setTimeout(() => this.connect(name, color, level), 3000);
    };
    this.ws.onerror = () => this.onStatus(false);
  }

  send(m: ClientMsg) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m)); }
}
