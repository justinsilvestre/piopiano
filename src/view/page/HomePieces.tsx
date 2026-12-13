import { actions } from "#state/app/appAction.ts";
import * as HomeList from "#state/library/homeList.ts";
import type { Piece } from "#state/library/piece.ts";
import type { Model } from "#state/page/homeModel.ts";
import { listMenuId, perPage } from "#state/page/homePieces.ts";
import type { Rows } from "#state/page/ownPieceRow.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { HomeCard } from "#view/page/HomeCard.tsx";
import { HomeMenu } from "#view/page/HomeMenu.tsx";
import { AddPiecesButton } from "#view/ui/AddPiecesButton.tsx";
import { ShowMore } from "#view/ui/ShowMore.tsx";

/** Shows the pieces of the list actually used, a page at a time. */
export function HomePieces({
  rows,
  model,
  arranged,
}: {
  rows: Rows;
  model: Model;
  arranged: Readonly<{ list: HomeList.HomeList; pieces: readonly Piece[] }>;
}) {
  const dispatch = useAppDispatch();
  const shown = perPage * model.pages;
  return (
    <section className="home-pieces" aria-labelledby={listMenuId}>
      <div className="home-pieces-heading">
        <h2 className="home-heading">
          <HomeMenu
            config={{
              id: listMenuId,
              label: HomeList.label(arranged.list),
              onToggle: () => dispatch(actions.homeMenuToggled("ListMenu")),
            }}
            options={HomeList.all.map((list) => ({
              label: HomeList.label(list),
              isChosen: list === arranged.list,
              onChoose: () => dispatch(actions.homeListChosen(list)),
            }))}
            isOpen={model.openMenu === "ListMenu"}
          />
        </h2>
        <AddPiecesButton
          onPress={() => dispatch(actions.homeImportPressed())}
        />
      </div>
      <ul className="home-cards">
        {arranged.pieces.slice(0, shown).map((piece) => (
          <HomeCard
            key={piece.id}
            rows={rows}
            list={arranged.list}
            piece={piece}
            place="home"
          />
        ))}
      </ul>
      <ShowMore
        onPress={() => dispatch(actions.homeMorePressed())}
        plural="pieces"
        shown={shown}
        total={arranged.pieces.length}
      />
    </section>
  );
}
