import type { Response } from 'express';
import type { RealtimeEvent, RealtimeEventType } from '../src/types/town.js';

class RealtimeHub {
  private clients = new Set<Response>();
  private heartbeatTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.heartbeatTimer = setInterval(() => {
      for (const res of this.clients) {
        try {
          res.write(': keep-alive\n\n');
        } catch {
          this.clients.delete(res);
        }
      }
    }, 25000);
    if (this.heartbeatTimer.unref) this.heartbeatTimer.unref();
  }

  addClient(res: Response) {
    this.clients.add(res);
    const event: RealtimeEvent = {
      type: 'connected',
      payload: { onlineCount: this.clients.size },
      timestamp: new Date().toISOString(),
    };
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  }

  removeClient(res: Response) {
    this.clients.delete(res);
  }

  broadcast(type: RealtimeEventType, payload: Record<string, unknown> = {}) {
    const event: RealtimeEvent = {
      type,
      payload,
      timestamp: new Date().toISOString(),
    };
    const data = `data: ${JSON.stringify(event)}\n\n`;
    for (const res of this.clients) {
      try {
        res.write(data);
      } catch {
        this.clients.delete(res);
      }
    }
  }

  getOnlineCount(): number {
    return this.clients.size;
  }
}

export const realtimeHub = new RealtimeHub();
