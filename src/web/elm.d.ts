declare module "*.elm" {
  import type { ElmApp, Flags } from "#web/protocol.ts";
  export const Elm: {
    Main: {
      init(options: { node?: HTMLElement | null; flags: Flags }): ElmApp;
    };
  };
}
