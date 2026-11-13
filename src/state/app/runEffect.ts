import { actions } from "#state/app/appAction.ts";
import type { Effect } from "#state/app/effect.ts";
import type {
  EffectContext,
  EffectRunner,
  EffectRunners,
} from "#state/app/effectRunner.ts";
import { bridgeEffectRunners } from "#state/bridge/bridgeEffectRunners.ts";

const appEffectRunners = {
  dispatch: ({ action }, { dispatch }) => dispatch(action),
  delay: ({ ms, action }, { effects, dispatch }) =>
    effects.setTimer(ms, () => dispatch(action)),
  focus: ({ elementId, action }, { effects, dispatch }) => {
    void effects.focus(elementId).then(() => action && dispatch(action));
  },
  // Changing the address reports the new one, as following a link or going back does.
  pushUrl: ({ url }, { effects, dispatch }) => {
    effects.pushUrl(url);
    dispatch(actions.appUrlChanged(effects.currentUrl()));
  },
  replaceUrl: ({ url }, { effects, dispatch }) => {
    effects.replaceUrl(url);
    dispatch(actions.appUrlChanged(effects.currentUrl()));
  },
  loadUrl: ({ url }, { effects }) => effects.loadUrl(url),
  readZone: (_effect, { effects, dispatch }) =>
    dispatch(actions.appZoneReceived(effects.zone())),
} satisfies EffectRunners<Exclude<Effect, { type: BridgeEffectType }>>;

type BridgeEffectType = keyof typeof bridgeEffectRunners;

const runners = {
  ...appEffectRunners,
  ...bridgeEffectRunners,
} satisfies EffectRunners<Effect>;

/** Performs one effect. Results come back as actions. */
export function runEffect(effect: Effect, context: EffectContext): void {
  const run = runners[effect.type] as EffectRunner<Effect>;
  run(effect, context);
}
