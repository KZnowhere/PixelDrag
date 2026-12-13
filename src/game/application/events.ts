export class EventBus<E extends object> {
  private channels = new Map<keyof E, Set<(event: unknown) => void>>();
  constructor(private readonly report: (error: unknown) => void = console.error) {}
  on<K extends keyof E>(type: K, listener: (event: E[K]) => void): () => void {
    const wrapped = (event: unknown) => listener(event as E[K]);
    const channel = this.channels.get(type) ?? new Set();
    channel.add(wrapped);
    this.channels.set(type, channel);
    return () => {
      channel.delete(wrapped);
      if (!channel.size && this.channels.get(type) === channel) this.channels.delete(type);
    };
  }
  emit<K extends keyof E>(type: K, event: E[K]): void {
    for (const listener of [...(this.channels.get(type) ?? [])]) {
      try { listener(event); } catch (error) { this.report(error); }
    }
  }
}
