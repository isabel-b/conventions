/**
 * Runtime assertions that double as TypeScript narrowing. Use at the top
 * of functions where an invariant *should* hold but the type system can't
 * prove it (e.g. data from the network, a value just unwrapped from a
 * Map.get).
 */
export class Preconditions {
  static checkState(condition: boolean, message?: string): asserts condition {
    if (!condition) {
      throw new Error(message ?? "Precondition failed");
    }
  }

  static checkExists<T>(
    value: T,
    message?: string,
  ): asserts value is NonNullable<T> {
    if (value == null) {
      throw new Error(message ?? "Value must not be null or undefined");
    }
  }
}
