import type { Posix, Zone } from "#core/time.ts";
import { ActionType } from "#state/app/actionType.ts";

/** The actions of the app as a whole, apart from those of its pages and of outside events. */
export const appActions = {
  /** The user followed a link to another address within the app. */
  appLinkClicked: (url: string) =>
    ({ type: ActionType.APP_LINK_CLICKED, url }) as const,
  /** The address changed, by following a link or going back or forward in the browser's history. */
  appUrlChanged: (url: string) =>
    ({ type: ActionType.APP_URL_CHANGED, url }) as const,
  /** Data read from outside the app, such as the stored records, could not be read. */
  appOutsideDataUndecodable: (error: string) =>
    ({ type: ActionType.APP_OUTSIDE_DATA_UNDECODABLE, error }) as const,
  appTick: (now: Posix) => ({ type: ActionType.APP_TICK, now }) as const,
  appZoneReceived: (zone: Zone) =>
    ({ type: ActionType.APP_ZONE_RECEIVED, zone }) as const,
  appNoticeDismissed: () =>
    ({ type: ActionType.APP_NOTICE_DISMISSED }) as const,
  appNoticeExpired: (text: string) =>
    ({ type: ActionType.APP_NOTICE_EXPIRED, text }) as const,
  appBadgeDismissed: () => ({ type: ActionType.APP_BADGE_DISMISSED }) as const,
  appAnalysisContinued: () =>
    ({ type: ActionType.APP_ANALYSIS_CONTINUED }) as const,
};

export type AppOwnAction = ReturnType<
  (typeof appActions)[keyof typeof appActions]
>;

export const isAppOwnAction = (action: {
  type: string;
}): action is AppOwnAction => action.type.startsWith("app/");
