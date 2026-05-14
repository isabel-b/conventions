import { action, computed, makeObservable, observable } from "mobx";

/**
 * A tiny MobX controller to demonstrate the pattern. Replace with your
 * real domain controller — load data via `getTrpcClient()` from
 * `~/utils/trpcClient`, mutate via the same client, expose @observable
 * state for components to render.
 *
 * Important: every @observable must be explicitly initialized (even to
 * `undefined`). Uninitialized observables silently break in production.
 */
export class HomeController {
  @observable count = 0;
  @observable label: string | undefined = undefined;

  constructor() {
    makeObservable(this);
  }

  @computed
  get doubled(): number {
    return this.count * 2;
  }

  @action
  increment(): void {
    this.count += 1;
  }

  @action
  reset(): void {
    this.count = 0;
  }
}

let controller: HomeController | undefined;

export function getHomeController(): HomeController {
  if (typeof window === "undefined") {
    throw new Error("HomeController is client-only");
  }
  controller ??= new HomeController();
  return controller;
}
