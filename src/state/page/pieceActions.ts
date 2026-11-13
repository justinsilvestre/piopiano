import type { Posix } from "#core/time.ts";
import { ActionType } from "#state/app/actionType.ts";
import type { Piece } from "#state/library/piece.ts";
import type { Section } from "#state/library/section.ts";
import type {
  CursorBox,
  MeasureBox,
  Menu,
  Mode,
  ScoreInfo,
  SectionForm,
} from "#state/page/piece.ts";
import type { Suggested } from "#state/page/sectionSuggestions.ts";
import type { Attempt } from "#state/progress/attempt.ts";
import type { Hands } from "#state/score/hand.ts";
import type { ChosenKey } from "#state/score/key.ts";

/** The actions of the piece page. */
export const pieceActions = {
  pieceScoreLoaded: (info: ScoreInfo) =>
    ({ type: ActionType.PIECE_SCORE_LOADED, info }) as const,
  pieceScoreFailed: (reason: string) =>
    ({ type: ActionType.PIECE_SCORE_FAILED, reason }) as const,
  pieceMeasureTapped: (measure: number, box: MeasureBox | undefined) =>
    ({ type: ActionType.PIECE_MEASURE_TAPPED, measure, box }) as const,
  pieceZoomChanged: (zoom: number) =>
    ({ type: ActionType.PIECE_ZOOM_CHANGED, zoom }) as const,
  pieceHandsChosen: (hands: Hands) =>
    ({ type: ActionType.PIECE_HANDS_CHOSEN, hands }) as const,
  pieceTempoChanged: (tempo: number) =>
    ({ type: ActionType.PIECE_TEMPO_CHANGED, tempo }) as const,
  pieceLoopToggled: () => ({ type: ActionType.PIECE_LOOP_TOGGLED }) as const,
  pieceMetronomeToggled: () =>
    ({ type: ActionType.PIECE_METRONOME_TOGGLED }) as const,
  pieceMenuToggled: (menu: Menu) =>
    ({ type: ActionType.PIECE_MENU_TOGGLED, menu }) as const,
  pieceMenuOpened: (menu: Menu) =>
    ({ type: ActionType.PIECE_MENU_OPENED, menu }) as const,
  pieceMenuLeft: (menu: Menu) =>
    ({ type: ActionType.PIECE_MENU_LEFT, menu }) as const,
  pieceMenuClosed: () => ({ type: ActionType.PIECE_MENU_CLOSED }) as const,
  pieceDividePressed: (section: Section) =>
    ({ type: ActionType.PIECE_DIVIDE_PRESSED, section }) as const,
  pieceDivisionFinished: () =>
    ({ type: ActionType.PIECE_DIVISION_FINISHED }) as const,
  pieceSectionSelected: (sectionId: string | undefined) =>
    ({ type: ActionType.PIECE_SECTION_SELECTED, sectionId }) as const,
  pieceOfferedSectionChosen: (sectionId: string | undefined) =>
    ({ type: ActionType.PIECE_OFFERED_SECTION_CHOSEN, sectionId }) as const,
  pieceSectionOfferDismissed: () =>
    ({ type: ActionType.PIECE_SECTION_OFFER_DISMISSED }) as const,
  pieceRangePickStarted: () =>
    ({ type: ActionType.PIECE_RANGE_PICK_STARTED }) as const,
  pieceRangePickCancelled: () =>
    ({ type: ActionType.PIECE_RANGE_PICK_CANCELLED }) as const,
  pieceTemporaryRangeCleared: () =>
    ({ type: ActionType.PIECE_TEMPORARY_RANGE_CLEARED }) as const,
  pieceSaveTemporaryPressed: () =>
    ({ type: ActionType.PIECE_SAVE_TEMPORARY_PRESSED }) as const,
  pieceNewSectionPressed: () =>
    ({ type: ActionType.PIECE_NEW_SECTION_PRESSED }) as const,
  pieceEditSectionPressed: (section: Section) =>
    ({ type: ActionType.PIECE_EDIT_SECTION_PRESSED, section }) as const,
  pieceSectionFormChanged: (form: SectionForm) =>
    ({ type: ActionType.PIECE_SECTION_FORM_CHANGED, form }) as const,
  pieceSectionFormSubmitted: () =>
    ({ type: ActionType.PIECE_SECTION_FORM_SUBMITTED }) as const,
  pieceSectionFormCancelled: () =>
    ({ type: ActionType.PIECE_SECTION_FORM_CANCELLED }) as const,
  pieceDeleteSectionPressed: (sectionId: string) =>
    ({ type: ActionType.PIECE_DELETE_SECTION_PRESSED, sectionId }) as const,
  pieceDeleteSectionConfirmed: (sectionId: string) =>
    ({ type: ActionType.PIECE_DELETE_SECTION_CONFIRMED, sectionId }) as const,
  pieceDeleteSectionCancelled: () =>
    ({ type: ActionType.PIECE_DELETE_SECTION_CANCELLED }) as const,
  pieceSuggestPressed: () =>
    ({ type: ActionType.PIECE_SUGGEST_PRESSED }) as const,
  pieceSuggestionSelected: (suggested: Suggested) =>
    ({ type: ActionType.PIECE_SUGGESTION_SELECTED, suggested }) as const,
  pieceSuggestionKept: (suggested: Suggested) =>
    ({ type: ActionType.PIECE_SUGGESTION_KEPT, suggested }) as const,
  pieceSuggestionEditPressed: (suggested: Suggested) =>
    ({ type: ActionType.PIECE_SUGGESTION_EDIT_PRESSED, suggested }) as const,
  pieceSuggestionDismissed: (suggested: Suggested) =>
    ({ type: ActionType.PIECE_SUGGESTION_DISMISSED, suggested }) as const,
  pieceAllSuggestionsKept: () =>
    ({ type: ActionType.PIECE_ALL_SUGGESTIONS_KEPT }) as const,
  pieceKeyPickerOpened: () =>
    ({ type: ActionType.PIECE_KEY_PICKER_OPENED }) as const,
  piecePieceKeyChosen: (chosenKey: ChosenKey | undefined) =>
    ({ type: ActionType.PIECE_PIECE_KEY_CHOSEN, chosenKey }) as const,
  pieceSectionDetailsOpened: (sectionId: string) =>
    ({ type: ActionType.PIECE_SECTION_DETAILS_OPENED, sectionId }) as const,
  pieceSectionDetailsClosed: () =>
    ({ type: ActionType.PIECE_SECTION_DETAILS_CLOSED }) as const,
  pieceModeChosen: (mode: Mode) =>
    ({ type: ActionType.PIECE_MODE_CHOSEN, mode }) as const,
  pieceStartPressed: () => ({ type: ActionType.PIECE_START_PRESSED }) as const,
  piecePausePressed: () => ({ type: ActionType.PIECE_PAUSE_PRESSED }) as const,
  pieceStopPressed: () => ({ type: ActionType.PIECE_STOP_PRESSED }) as const,
  pieceAgainPressed: () => ({ type: ActionType.PIECE_AGAIN_PRESSED }) as const,
  pieceNextSectionPressed: (sectionId: string) =>
    ({ type: ActionType.PIECE_NEXT_SECTION_PRESSED, sectionId }) as const,
  pieceSummaryDismissed: () =>
    ({ type: ActionType.PIECE_SUMMARY_DISMISSED }) as const,
  pieceShortcutPressed: (key: string) =>
    ({ type: ActionType.PIECE_SHORTCUT_PRESSED, key }) as const,
  pieceKeyboardToggled: () =>
    ({ type: ActionType.PIECE_KEYBOARD_TOGGLED }) as const,
  pieceScreenKeyPressed: (midi: number) =>
    ({ type: ActionType.PIECE_SCREEN_KEY_PRESSED, midi }) as const,
  pieceScreenKeyReleased: (midi: number) =>
    ({ type: ActionType.PIECE_SCREEN_KEY_RELEASED, midi }) as const,
  pieceCursorPlaced: (box: CursorBox) =>
    ({ type: ActionType.PIECE_CURSOR_PLACED, box }) as const,
  pieceChordWindowElapsed: (now: Posix) =>
    ({ type: ActionType.PIECE_CHORD_WINDOW_ELAPSED, now }) as const,
  pieceIdleTimeElapsed: (keyPresses: number) =>
    ({ type: ActionType.PIECE_IDLE_TIME_ELAPSED, keyPresses }) as const,
  /** A key was pressed anywhere on the page. `targetTagName` is the tag name of the focused element, if any. */
  pieceKeyDown: (key: string, targetTagName: string | undefined) =>
    ({ type: ActionType.PIECE_KEY_DOWN, key, targetTagName }) as const,
  /** Asks the app to record an attempt, which it gives an id. */
  pieceRecordAttemptRequested: (attempt: Omit<Attempt, "id">) =>
    ({ type: ActionType.PIECE_RECORD_ATTEMPT_REQUESTED, attempt }) as const,
  /** Asks the app to store a new section, which it gives an id. */
  pieceCreateSectionRequested: (section: Omit<Section, "id">) =>
    ({ type: ActionType.PIECE_CREATE_SECTION_REQUESTED, section }) as const,
  /** Asks the app to store new sections, which it gives ids. */
  pieceCreateSectionsRequested: (sections: readonly Omit<Section, "id">[]) =>
    ({ type: ActionType.PIECE_CREATE_SECTIONS_REQUESTED, sections }) as const,
  pieceUpdateSectionRequested: (section: Section) =>
    ({ type: ActionType.PIECE_UPDATE_SECTION_REQUESTED, section }) as const,
  pieceUpdatePieceRequested: (piece: Piece) =>
    ({ type: ActionType.PIECE_UPDATE_PIECE_REQUESTED, piece }) as const,
  pieceDeleteSectionRequested: (sectionId: string) =>
    ({ type: ActionType.PIECE_DELETE_SECTION_REQUESTED, sectionId }) as const,
  /** A key was pressed on the on-screen keyboard. */
  pieceKeyPressedRequested: (midi: number) =>
    ({ type: ActionType.PIECE_KEY_PRESSED_REQUESTED, midi }) as const,
  pieceKeyReleasedRequested: (midi: number) =>
    ({ type: ActionType.PIECE_KEY_RELEASED_REQUESTED, midi }) as const,
  pieceModeRememberedRequested: (mode: Mode) =>
    ({ type: ActionType.PIECE_MODE_REMEMBERED_REQUESTED, mode }) as const,
  /** Reports a run through every step of the whole piece. The app gives the attempt an id. */
  pieceWholeRunFinishedRequested: (attempt: Omit<Attempt, "id">) =>
    ({ type: ActionType.PIECE_WHOLE_RUN_FINISHED_REQUESTED, attempt }) as const,
};

export type PieceAction = ReturnType<
  (typeof pieceActions)[keyof typeof pieceActions]
>;

export const isPieceAction = (action: {
  type: string;
}): action is PieceAction => action.type.startsWith("piece/");
