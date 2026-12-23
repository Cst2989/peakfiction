// Node 22 lacks AsyncDisposableStack (Node 24 has it). The test network needs it.
// Import this before '@atproto/dev-env'. Development only.
type Disposer = () => unknown;

class AsyncDisposableStackPolyfill {
  #stack: Disposer[] = [];
  #disposed = false;
  get disposed(): boolean {
    return this.#disposed;
  }
  use<T extends Partial<AsyncDisposable & Disposable> | null | undefined>(value: T): T {
    if (value) {
      const dispose = value[Symbol.asyncDispose] ?? value[Symbol.dispose];
      if (typeof dispose !== 'function') throw new TypeError('Object is not disposable');
      this.#stack.push(() => dispose.call(value));
    }
    return value;
  }
  adopt<T>(value: T, onDispose: (value: T) => unknown): T {
    this.#stack.push(() => onDispose(value));
    return value;
  }
  defer(onDispose: Disposer): void {
    this.#stack.push(onDispose);
  }
  move(): AsyncDisposableStackPolyfill {
    const next = new AsyncDisposableStackPolyfill();
    next.#stack = this.#stack;
    this.#stack = [];
    this.#disposed = true;
    return next;
  }
  async disposeAsync(): Promise<void> {
    if (this.#disposed) return;
    this.#disposed = true;
    const errors: unknown[] = [];
    for (const dispose of this.#stack.reverse()) {
      try {
        await dispose();
      } catch (error) {
        errors.push(error);
      }
    }
    this.#stack = [];
    if (errors.length === 1) throw errors[0];
    if (errors.length > 1) throw new AggregateError(errors, 'Errors while disposing');
  }
  [Symbol.asyncDispose](): Promise<void> {
    return this.disposeAsync();
  }
}

const scope = globalThis as unknown as Record<string, unknown>;
scope.AsyncDisposableStack ??= AsyncDisposableStackPolyfill;
