/**
 * Fills in the details of a piece from what the assistant proposed, without replacing anything
 * the user typed, or takes on all of the proposals at the user's request.
 */

import type { Proposal, Proposals } from "#state/assistant/reply.ts";
import * as Words from "#state/assistant/words.ts";
import type { Detail, Filled } from "#state/library/detail.ts";
import type { FileDetails } from "#state/library/fileDetails.ts";
import type { Details, Piece } from "#state/library/piece.ts";

/**
 * Fills in each empty detail, and replaces a title, composer, or arranger the file gave only with a
 * fuller form of the same, such as "Frédéric Chopin" for "Chopin". A detail that differs from the
 * file's was typed by the user and is kept. Each detail filled in is recorded with where it came from.
 */
export function fill(
  fromFile: FileDetails,
  proposals: Proposals,
  piece: Piece,
): Piece {
  const title = replacement(
    fromFile.title === "" && piece.title === piece.fileName,
    fromFile.title,
    piece.title,
    proposals.title,
  );
  const composer = replacement(
    false,
    fromFile.composer,
    piece.composer,
    proposals.composer,
  );
  const arranger = replacement(
    false,
    fromFile.arranger,
    piece.arranger,
    proposals.arranger,
  );
  const genre = unlessSet(piece.genre, proposals.genre);
  const finalGenre = orCurrent(piece.genre, genre);
  const period =
    finalGenre === undefined || finalGenre === "Classical"
      ? unlessSet(piece.period, proposals.period)
      : undefined;

  const filled = [
    filledFrom("Title", title),
    filledFrom("Composer", composer),
    filledFrom("Arranger", arranger),
    filledFrom("Genre", genre),
    filledFrom("Period", period),
  ].filter((entry) => entry !== undefined);

  return {
    ...piece,
    title: valueOr(piece.title, title),
    composer: valueOr(piece.composer, composer),
    arranger: valueOr(piece.arranger, arranger),
    genre: finalGenre,
    period: orCurrent(piece.period, period),
    filledByAssistant: [
      ...piece.filledByAssistant.filter(
        (entry) => !filled.some((added) => added.detail === entry.detail),
      ),
      ...filled,
    ],
  };
}

/** Takes on every proposed detail, as when the user chooses to keep all of them. */
export function adoptAll(proposals: Proposals, details: Details): Details {
  return {
    title: valueOr(details.title, proposals.title),
    composer: valueOr(details.composer, proposals.composer),
    arranger: valueOr(details.arranger, proposals.arranger),
    genre: orCurrent(details.genre, proposals.genre),
    period: orCurrent(details.period, proposals.period),
  };
}

/**
 * The proposal, if it may take the place of the current value: when the current value is empty or
 * stands in for a missing one, or when it is the file's and the proposal is a fuller form of it.
 */
function replacement(
  standsIn: boolean,
  fileValue: string,
  current: string,
  proposal: Proposal<string> | undefined,
): Proposal<string> | undefined {
  const mayReplace = (candidate: Proposal<string>) =>
    candidate.value !== current &&
    (current === "" ||
      standsIn ||
      (current === fileValue && Words.isFullerForm(current, candidate.value)));
  return proposal !== undefined && mayReplace(proposal) ? proposal : undefined;
}

function unlessSet<A>(
  current: A | undefined,
  proposal: Proposal<A> | undefined,
): Proposal<A> | undefined {
  return current === undefined ? proposal : undefined;
}

function orCurrent<A>(
  current: A | undefined,
  proposal: Proposal<A> | undefined,
): A | undefined {
  return proposal === undefined ? current : proposal.value;
}

function valueOr(current: string, proposal: Proposal<string> | undefined) {
  return proposal === undefined ? current : proposal.value;
}

function filledFrom(
  detail: Detail,
  proposal: Proposal<unknown> | undefined,
): Filled | undefined {
  return proposal === undefined
    ? undefined
    : { detail, source: proposal.source };
}
