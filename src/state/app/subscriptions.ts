import { ActionType } from "#state/app/actionType.ts";
import { actions } from "#state/app/appAction.ts";
import type { AppState } from "#state/app/appState.ts";
import type { Subscription } from "#state/app/subscription.ts";
import * as Collection from "#state/page/collection.ts";
import * as HarmonicAnalysis from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import * as Home from "#state/page/home.ts";
import * as Library from "#state/page/library.ts";
import * as PiecePage from "#state/page/piece.ts";
import * as InstrumentBadge from "#state/ui/instrumentBadge.ts";

/** The outside events the app listens to: the clock, and those the open pages and the instrument badge ask for. */
export function subscriptions(model: AppState): readonly Subscription[] {
  return [
    { type: "every", ms: 1000, actionType: ActionType.APP_TICK },
    ...(model.piece === undefined ? [] : PiecePage.subscriptions(model.piece)),
    ...Home.subscriptions(model.home),
    ...Library.subscriptions(model.library),
    ...Collection.subscriptions(model.collection),
    ...(model.route.kind === "HarmonicAnalysisRoute" ||
    model.route.kind === "PieceAnalysisRoute"
      ? HarmonicAnalysis.subscriptions
      : []),
    ...(model.instrumentBadge.open ? badgeSubscriptions : []),
  ];
}

const badgeSubscriptions: readonly Subscription[] = [
  {
    type: "mouseDownOutside",
    elementId: InstrumentBadge.elementId,
    action: actions.appBadgeDismissed(),
  },
  { type: "keyDown", key: "Escape", action: actions.appBadgeDismissed() },
];
