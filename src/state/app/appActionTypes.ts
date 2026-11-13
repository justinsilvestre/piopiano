export const appActionTypes = {
  APP_LINK_CLICKED: "app/linkClicked",
  APP_URL_CHANGED: "app/urlChanged",
  APP_BRIDGE_EVENT_UNDECODABLE: "app/bridgeEventUndecodable",
  APP_TICK: "app/tick",
  APP_ZONE_RECEIVED: "app/zoneReceived",
  APP_NOTICE_DISMISSED: "app/noticeDismissed",
  APP_NOTICE_EXPIRED: "app/noticeExpired",
  APP_BADGE_DISMISSED: "app/badgeDismissed",
  APP_ANALYSIS_CONTINUED: "app/analysisContinued",
} as const;
