import { ActionType, featureActionTypes } from "#state/app/actionType.ts";

const partsCount = featureActionTypes.reduce(
  (count, part) => count + Object.keys(part).length,
  0,
);

describe("ActionType", () => {
  it("keeps a name for every name its parts declare", () => {
    expect(Object.keys(ActionType)).toHaveLength(partsCount);
  });

  it("keeps a distinct value for every name its parts declare", () => {
    expect(new Set(Object.values(ActionType)).size).toBe(partsCount);
  });
});
