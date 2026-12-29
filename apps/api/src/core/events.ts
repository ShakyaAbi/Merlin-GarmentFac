type EventListener<T = unknown> = (payload: T) => void | Promise<void>;

class EventBus {
  private listeners = new Map<string, Set<EventListener>>();

  on<T = unknown>(event: string, listener: EventListener<T>): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(listener as EventListener);
  }

  off<T = unknown>(event: string, listener: EventListener<T>): void {
    const set = this.listeners.get(event);
    if (set) {
      set.delete(listener as EventListener);
      if (set.size === 0) {
        this.listeners.delete(event);
      }
    }
  }

  async emit<T = unknown>(event: string, payload: T): Promise<void> {
    const set = this.listeners.get(event);
    if (!set) return;
    await Promise.all(Array.from(set).map((listener) => listener(payload)));
  }

  listenerCount(event: string): number {
    return this.listeners.get(event)?.size ?? 0;
  }

  removeAllListeners(): void {
    this.listeners.clear();
  }
}

export const eventBus = new EventBus();

export type { EventListener };
