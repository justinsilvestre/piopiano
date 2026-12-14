import clsx from "clsx";
import type { MouseEvent } from "react";
import { actions } from "#state/app/appAction.ts";
import type { NoteColors } from "#state/noteColors.ts";
import type { Mode, Model } from "#state/page/piece.ts";
import * as Piece from "#state/page/piece.ts";
import {
  type HandMedal,
  handMedal,
  isLoaded,
  isOneHanded,
} from "#state/page/pieceDock.ts";
import type { Attempt } from "#state/progress/attempt.ts";
import * as Score from "#state/progress/score.ts";
import type { Hands } from "#state/score/hand.ts";
import * as Hand from "#state/score/hand.ts";
import * as Aria from "#state/ui/aria.ts";
import * as Medal from "#state/ui/medal.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { PieceDockNoteColors } from "#view/page/PieceDockNoteColors.tsx";
import { MedalBadge } from "#view/ui/Medal.tsx";

/**
 * The controls docked at the bottom of the score view: the transport joined with the current mode, the hands, the tempo with the metronome, and a menu of less-used settings.
 * `attempts` are those of the selected section or the whole piece, for the medals each hand has earned on its own.
 */
export function PieceDock({
  model,
  attempts,
  noteColors,
  playOtherHand,
}: {
  model: Model;
  attempts: readonly Attempt[];
  noteColors: NoteColors;
  playOtherHand: boolean;
}) {
  return (
    <div
      className="piece-dock"
      role="toolbar"
      aria-label="Playback"
      onMouseDown={keepFocusOffButtons}
    >
      <div className="dock-transport">
        <TransportButtons model={model} />
        <ModeControl model={model} />
      </div>
      {isOneHanded(model.score) ? null : (
        <HandsControl model={model} attempts={attempts} />
      )}
      <TempoControl model={model} />
      <MoreMenu
        model={model}
        noteColors={noteColors}
        playOtherHand={playOtherHand}
      />
    </div>
  );
}

/** Keeps a button clicked with the mouse from taking focus, so that Space goes on starting and stopping runs instead of pressing that button again. */
function keepFocusOffButtons(event: MouseEvent) {
  if (event.target instanceof Element && event.target.closest("button"))
    event.preventDefault();
}

function TransportButtons({ model }: { model: Model }) {
  const dispatch = useAppDispatch();
  switch (model.activity.kind) {
    case "Listening":
      return (
        <>
          <IconButton
            label="Pause"
            iconClass="icon-pause"
            onClick={() => dispatch(actions.piecePausePressed())}
          />
          <IconButton
            label="Stop"
            iconClass="icon-stop"
            onClick={() => dispatch(actions.pieceStopPressed())}
          />
        </>
      );
    case "ListenPaused":
      return (
        <>
          <IconButton
            label="Resume"
            iconClass="icon-play"
            onClick={() => dispatch(actions.pieceStartPressed())}
          />
          <IconButton
            label="Stop"
            iconClass="icon-stop"
            onClick={() => dispatch(actions.pieceStopPressed())}
          />
        </>
      );
    case "Learning":
    case "Performing":
      return (
        <IconButton
          label="Stop"
          iconClass="icon-stop"
          onClick={() => dispatch(actions.pieceStopPressed())}
        />
      );
    default:
      return (
        // biome-ignore lint/a11y/useButtonType: the DOM must match the original markup
        <button
          className="dock-button dock-start"
          aria-label="Start"
          title={`Start ${Piece.modeLabel(model.mode)} from the cursor (Space)`}
          disabled={!isLoaded(model.score) || Piece.isDividing(model)}
          onClick={() => dispatch(actions.pieceStartPressed())}
        >
          <Icon iconClass="icon-play" />
        </button>
      );
  }
}

function IconButton({
  label,
  iconClass,
  onClick,
}: {
  label: string;
  iconClass: string;
  onClick: () => void;
}) {
  return (
    // biome-ignore lint/a11y/useButtonType: the DOM must match the original markup
    <button
      className="dock-button"
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <Icon iconClass={iconClass} />
    </button>
  );
}

function Icon({ iconClass }: { iconClass: string }) {
  return <span className={`icon ${iconClass}`} aria-hidden="true" />;
}

const modeOptions = [
  ["Listen", "the app plays the section"],
  ["Learn", "waits for the right notes"],
  ["Perform", "steady tempo, scored"],
] as const;

/** The button naming the current mode, which opens the menu of modes. */
function ModeControl({ model }: { model: Model }) {
  const dispatch = useAppDispatch();
  return (
    <div className="menu-anchor" id={Piece.menuElementId("ModeMenu")}>
      <button
        className="dock-button dock-mode"
        {...Aria.expanded(model.openMenu === "ModeMenu")}
        aria-haspopup="menu"
        aria-label={`Mode: ${Piece.modeLabel(model.mode)}`}
        onClick={() => dispatch(actions.pieceMenuToggled("ModeMenu"))}
      >
        {Piece.modeLabel(model.mode)}
        <span className="icon icon-chevron" aria-hidden="true" />
      </button>
      {model.openMenu === "ModeMenu" ? (
        <div className="popover popover-up mode-menu" role="menu">
          {modeOptions.map(([mode, description]) => (
            <ModeOption
              key={mode}
              current={model.mode}
              mode={mode}
              description={description}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ModeOption({
  current,
  mode,
  description,
}: {
  current: Mode;
  mode: Mode;
  description: string;
}) {
  const dispatch = useAppDispatch();
  return (
    <button
      className={clsx("menu-item", { "menu-item-current": mode === current })}
      // biome-ignore lint/a11y/useAriaPropsForRole: Aria.checked supplies aria-checked
      role="menuitemradio"
      {...Aria.checked(mode === current)}
      onClick={() => dispatch(actions.pieceModeChosen(mode))}
    >
      <span className="menu-item-name">{Piece.modeLabel(mode)}</span>
      <span className="menu-item-note">{description}</span>
    </button>
  );
}

const handsOptions = [
  ["LeftOnly", "Left"],
  ["Both", "Both"],
  ["RightOnly", "Right"],
] as const;

/** Left, Both, or Right, with a small medal on Left and Right when that hand alone has earned one. */
function HandsControl({
  model,
  attempts,
}: {
  model: Model;
  attempts: readonly Attempt[];
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: the DOM must match the original markup
    <div className="segmented" role="group" aria-label="Hands">
      {handsOptions.map(([hands, label]) => (
        <HandsButton
          key={hands}
          current={model.hands}
          hands={hands}
          label={label}
          medal={
            hands === "Both"
              ? undefined
              : handMedal(model.mode, hands, attempts)
          }
        />
      ))}
    </div>
  );
}

function HandsButton({
  current,
  hands,
  label,
  medal,
}: {
  current: Hands;
  hands: Hands;
  label: string;
  medal: HandMedal | undefined;
}) {
  const dispatch = useAppDispatch();
  const description =
    medal === undefined
      ? undefined
      : `${Hand.handsLabel(hands)}, ${Medal.label(medal.mode, medal.score)}`;
  return (
    <button
      className={clsx("button", "hands-button", {
        "button-selected": current === hands,
      })}
      {...Aria.pressed(current === hands)}
      aria-label={description}
      title={description}
      onClick={() => dispatch(actions.pieceHandsChosen(hands))}
    >
      {label}
      {medal === undefined ? null : (
        <MedalBadge mode={medal.mode} earned={Score.medal(medal.score)} />
      )}
    </button>
  );
}

/** The tempo as a percentage of the written tempo, with the metronome joined to it, since it clicks at that tempo. */
function TempoControl({ model }: { model: Model }) {
  const dispatch = useAppDispatch();
  return (
    // biome-ignore lint/a11y/useSemanticElements: the DOM must match the original markup
    <div className="segmented stepper" role="group" aria-label="Tempo">
      {/* biome-ignore lint/a11y/useButtonType: the DOM must match the original markup */}
      <button
        className="button"
        aria-label="Slower"
        disabled={model.tempoPercent <= 20}
        onClick={() =>
          dispatch(actions.pieceTempoChanged(model.tempoPercent - 5))
        }
      >
        −
      </button>
      <span className="stepper-value" aria-live="polite">
        {model.tempoPercent}%
      </span>
      {/* biome-ignore lint/a11y/useButtonType: the DOM must match the original markup */}
      <button
        className="button"
        aria-label="Faster"
        disabled={model.tempoPercent >= 150}
        onClick={() =>
          dispatch(actions.pieceTempoChanged(model.tempoPercent + 5))
        }
      >
        +
      </button>
      <button
        className={clsx("button", "button-icon", {
          "button-selected": model.metronome,
        })}
        {...Aria.pressed(model.metronome)}
        aria-label="Metronome"
        title="Metronome"
        onClick={() => dispatch(actions.pieceMetronomeToggled())}
      >
        <Icon iconClass="icon-metronome" />
      </button>
    </div>
  );
}

/** Settings changed now and then: the on-screen keyboard, the zoom, the note colors, and whether the app plays the other hand, with a way to the sound settings. */
function MoreMenu({
  model,
  noteColors,
  playOtherHand,
}: {
  model: Model;
  noteColors: NoteColors;
  playOtherHand: boolean;
}) {
  const dispatch = useAppDispatch();
  return (
    <div className="menu-anchor dock-more" id={Piece.menuElementId("MoreMenu")}>
      <button
        className="button"
        {...Aria.expanded(model.openMenu === "MoreMenu")}
        onClick={() => dispatch(actions.pieceMenuToggled("MoreMenu"))}
      >
        More
      </button>
      {model.openMenu === "MoreMenu" ? (
        <div className="popover popover-up popover-end more-menu">
          <button
            className="menu-row"
            // biome-ignore lint/a11y/useAriaPropsForRole: Aria.checked supplies aria-checked
            role="switch"
            {...Aria.checked(model.keyboardShown)}
            onClick={() => dispatch(actions.pieceKeyboardToggled())}
          >
            <span className="menu-row-label">On-screen keyboard</span>
            <span
              className={clsx("switch", { "switch-on": model.keyboardShown })}
              aria-hidden="true"
            />
          </button>
          <ZoomRow model={model} />
          <PieceDockNoteColors noteColors={noteColors} />
          <OtherHandRow playOtherHand={playOtherHand} />
          <a className="menu-row" href="/settings">
            <span className="menu-row-label">Sound settings</span>
            <span className="menu-row-note">›</span>
          </a>
        </div>
      ) : null}
    </div>
  );
}

/** A switch for whether the app plays the hand the user is not practicing, in Learn and Perform modes. */
function OtherHandRow({ playOtherHand }: { playOtherHand: boolean }) {
  const dispatch = useAppDispatch();
  return (
    <button
      type="button"
      className="menu-row"
      // biome-ignore lint/a11y/useAriaPropsForRole: Aria.checked supplies aria-checked
      role="switch"
      {...Aria.checked(playOtherHand)}
      title="When you practice one hand, the app plays the other hand"
      onClick={() => dispatch(actions.pieceOtherHandToggled())}
    >
      <span className="menu-row-label">Play the other hand</span>
      <span
        className={clsx("switch", { "switch-on": playOtherHand })}
        aria-hidden="true"
      />
    </button>
  );
}

function ZoomRow({ model }: { model: Model }) {
  const dispatch = useAppDispatch();
  return (
    <div className="menu-row">
      <span className="menu-row-label">Zoom</span>
      {/* biome-ignore lint/a11y/useSemanticElements: the DOM must match the original markup */}
      <div className="segmented stepper" role="group" aria-label="Zoom">
        {/* biome-ignore lint/a11y/useButtonType: the DOM must match the original markup */}
        <button
          className="button"
          aria-label="Zoom out"
          disabled={model.zoomPercent <= 40}
          onClick={() =>
            dispatch(actions.pieceZoomChanged(model.zoomPercent - 10))
          }
        >
          −
        </button>
        <span className="stepper-value">{model.zoomPercent}%</span>
        {/* biome-ignore lint/a11y/useButtonType: the DOM must match the original markup */}
        <button
          className="button"
          aria-label="Zoom in"
          disabled={model.zoomPercent >= 200}
          onClick={() =>
            dispatch(actions.pieceZoomChanged(model.zoomPercent + 10))
          }
        >
          +
        </button>
      </div>
    </div>
  );
}
