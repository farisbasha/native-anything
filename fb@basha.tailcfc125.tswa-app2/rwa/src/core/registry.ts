/**
 * A tiny ordered registry: built-ins register themselves in one line, an unknown id is an error that lists the
 * known ids. Used for every in-repo extension point that used to be an if/else over a closed union
 * (corpus importers, database adapters, sinks). Internal: the public contract is the command-adapter protocol
 * (docs/contributing/adapters.md), not this class.
 */
export class Registry<T extends { id: string }> {
  private items = new Map<string, T>();
  constructor(readonly what: string) {}

  register(item: T): this {
    if (this.items.has(item.id)) throw new Error(`${this.what} "${item.id}" is already registered`);
    this.items.set(item.id, item);
    return this;
  }

  has(id: string): boolean {
    return this.items.has(id);
  }

  find(id: string): T | undefined {
    return this.items.get(id);
  }

  get(id: string): T {
    const v = this.items.get(id);
    if (!v) throw new Error(`unknown ${this.what} "${id}" (known: ${this.ids().join(', ')})`);
    return v;
  }

  list(): T[] {
    return [...this.items.values()];
  }

  ids(): string[] {
    return [...this.items.keys()];
  }
}
