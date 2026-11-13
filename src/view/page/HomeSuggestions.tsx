import { equals } from "#core/equals.ts";
import { actions } from "#state/app/appAction.ts";
import type { Model } from "#state/page/homeModel.ts";
import {
  atGrade,
  gradeInUse,
  gradeMenuId,
  gradeName,
  gradeOptions,
  type Suggested,
} from "#state/page/homeSuggestions.ts";
import type { Rows } from "#state/page/ownPieceRow.ts";
import * as Route from "#state/route.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { HomeMenu } from "#view/page/HomeMenu.tsx";
import { OwnPieceRowRow } from "#view/page/OwnPieceRow.tsx";

/** Home's suggestions, under a heading whose grade is a menu. */
export function HomeSuggestions({
  rows,
  model,
  suggested,
}: {
  rows: Rows;
  model: Model;
  suggested: Suggested;
}) {
  const dispatch = useAppDispatch();
  const grade = gradeInUse(suggested.setting, suggested.estimate);
  return (
    <section
      className="home-suggestions"
      aria-labelledby="home-suggestions-heading"
    >
      <div className="home-suggestions-heading">
        <h2 id="home-suggestions-heading" className="home-heading">
          Suggested for you
        </h2>
        <div className="home-suggestions-around">
          Pieces you haven't practiced yet, around
          <HomeMenu
            config={{
              id: gradeMenuId,
              label: gradeName(grade),
              onToggle: () => dispatch(actions.homeMenuToggled("GradeMenu")),
            }}
            options={gradeOptions(suggested.estimate.grade).map(
              ([label, setting]) => ({
                label,
                isChosen: equals(setting, suggested.setting),
                onChoose: () => dispatch(actions.homeGradeChosen(setting)),
              }),
            )}
            isOpen={model.openMenu === "GradeMenu"}
          />
        </div>
      </div>
      {suggested.setting.kind === "WorkedOut" &&
      suggested.estimate.signal === "NoSignal" ? (
        <p className="home-suggestions-note">
          Showing beginner pieces for now. Choose your grade if you're further
          along.
        </p>
      ) : null}
      <div className="home-suggestions-panel">
        <ul className="piece-rows" aria-label="Suggested pieces">
          {suggested.pieces.map((piece) => (
            <OwnPieceRowRow
              key={piece.id}
              rows={rows}
              withCollection={true}
              piece={piece}
              place="home"
            />
          ))}
        </ul>
        <div className="home-suggestions-footer">
          <a
            className="home-suggestions-more"
            href={Route.toPath({ kind: "LibraryRoute", ...atGrade(grade) })}
          >
            {`More at ${gradeName(grade)} in the library`}
          </a>
          <span className="home-suggestions-own">
            Have a score of your own?
          </span>
          <button
            type="button"
            className="button"
            onClick={() => dispatch(actions.homeImportPressed())}
          >
            Add pieces
          </button>
        </div>
      </div>
    </section>
  );
}
