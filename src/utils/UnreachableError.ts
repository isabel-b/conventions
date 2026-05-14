/**
 * Throw at the default branch of an exhaustive switch on a discriminated
 * union. The `never` parameter type ensures TypeScript errors at compile
 * time if a new case is added to the union and not handled.
 *
 * @example
 *   switch (animal.type) {
 *     case "dog": return animal.bark();
 *     case "cat": return animal.meow();
 *     default: throw new UnreachableError(animal);
 *   }
 */
export class UnreachableError extends Error {
  constructor(value: never) {
    super(`Unreachable case: ${JSON.stringify(value)}`);
    this.name = "UnreachableError";
  }
}
