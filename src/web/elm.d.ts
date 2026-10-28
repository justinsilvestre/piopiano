declare module "*.elm" {
  import type { ElmApp, Flags } from "./protocol";
  export const Elm: {
    Main: {
      init(options: { node?: HTMLElement | null; flags: Flags }): ElmApp;
    };
  };
}
