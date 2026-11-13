import type { AppAction } from "#state/app/appAction.ts";
import { actions } from "#state/app/appAction.ts";
import { dispatch } from "#state/app/effect.ts";
import * as Home from "#state/page/home.ts";
import * as Settings from "#state/settings.ts";

function effectsOf(action: AppAction) {
  return Home.update(Settings.default_, action, Home.init)[1];
}

function modelAfter(homeActions: readonly AppAction[]): Home.Model {
  return homeActions.reduce(
    (model, action) => Home.update(Settings.default_, action, model)[0],
    Home.init,
  );
}

describe("Page.Home.update", () => {
  it("saves the chosen list with the settings", () => {
    expect(effectsOf(actions.homeListChosen("BestScores"))).toEqual([
      dispatch(
        actions.homeSaveSettingsRequested({
          ...Settings.default_,
          homeList: "BestScores",
        }),
      ),
    ]);
  });

  it("saves the chosen suggestion grade with the settings", () => {
    expect(
      effectsOf(actions.homeGradeChosen({ kind: "ChosenGrade", value: 4 })),
    ).toEqual([
      dispatch(
        actions.homeSaveSettingsRequested({
          ...Settings.default_,
          suggestionGrade: { kind: "ChosenGrade", value: 4 },
        }),
      ),
    ]);
  });

  it("closes the menu once a list is chosen", () => {
    expect(
      modelAfter([
        actions.homeMenuToggled("ListMenu"),
        actions.homeListChosen("RecentlyOpened"),
      ]).openMenu,
    ).toEqual(undefined);
  });

  it("shows another page of pieces", () => {
    expect(
      modelAfter([actions.homeMorePressed(), actions.homeMorePressed()]).pages,
    ).toEqual(3);
  });

  it("starts again at one page when another list is chosen", () => {
    expect(
      modelAfter([
        actions.homeMorePressed(),
        actions.homeListChosen("RecentlyOpened"),
      ]).pages,
    ).toEqual(1);
  });
});
