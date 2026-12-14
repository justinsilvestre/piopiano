import * as HomeList from "#state/library/homeList.ts";
import { suggested } from "#state/page/home.ts";
import type { Model } from "#state/page/homeModel.ts";
import * as PieceRow from "#state/page/libraryPieceRow.ts";
import * as PieceProgress from "#state/progress/pieceProgress.ts";
import * as Session from "#state/session.ts";
import { HomeCalendar } from "#view/page/HomeCalendar.tsx";
import { HomePieces } from "#view/page/HomePieces.tsx";
import { HomeSuggestions } from "#view/page/HomeSuggestions.tsx";
import { HomeTraining } from "#view/page/HomeTraining.tsx";
import { HomeWelcome } from "#view/page/HomeWelcome.tsx";
import { OwnPiecesDialog } from "#view/page/OwnPieces.tsx";

/** The first screen: the user's pieces, today's training, the practice calendar, and pieces suggested at the user's grade. */
export function Home({
  session,
  model,
}: {
  session: Session.Session;
  model: Model;
}) {
  const grades = Session.pieceGrades(session);
  const progress = PieceProgress.byPiece(session.data.attempts);
  const pieces = Session.pieces(session);
  const arranged = HomeList.arrange(
    progress,
    session.data.settings.homeList,
    pieces,
  );
  const isFirstVisit =
    arranged.pieces.length === 0 &&
    session.data.pieces.length === 0 &&
    progress.size === 0;
  const rows = {
    session,
    found: PieceRow.context(session, grades, progress, undefined),
    own: model.own,
  };
  return (
    <main className="page page-home">
      <h1 className="visually-hidden">Home</h1>
      {isFirstVisit ? (
        <div className="home-first-visit">
          <HomeWelcome session={session} grades={grades} />
          <HomeTraining session={session} />
        </div>
      ) : (
        <div className="home-layout">
          <HomePieces rows={rows} model={model} arranged={arranged} />
          <div className="home-side">
            <HomeTraining session={session} />
            <HomeCalendar session={session} />
          </div>
          <HomeSuggestions
            rows={rows}
            model={model}
            suggested={suggested(rows, pieces)}
          />
        </div>
      )}
      <OwnPiecesDialog session={session} model={model.own} place="home" />
    </main>
  );
}
