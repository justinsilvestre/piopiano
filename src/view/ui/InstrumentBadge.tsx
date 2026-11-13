import clsx from "clsx";
import type { FocusEvent } from "react";
import { member } from "#core/list.ts";
import { actions } from "#state/app/appAction.ts";
import * as Midi from "#state/midi.ts";
import * as Aria from "#state/ui/aria.ts";
import * as InstrumentBadgeState from "#state/ui/instrumentBadge.ts";
import { useAppDispatch } from "#view/app/hooks.ts";

/** The instrument status at the top of each screen, whose menu lists the connected MIDI inputs. */
export function InstrumentBadge({
  midi,
  state,
}: {
  midi: Midi.State;
  state: InstrumentBadgeState.State;
}) {
  const dispatch = useAppDispatch();
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the badge takes focus so that clicks inside it do not count as focus leaving it
    <div
      className="instrument-badge"
      id={InstrumentBadgeState.elementId}
      tabIndex={state.open ? -1 : undefined}
      onBlur={state.open ? closeWhenFocusLeaves : undefined}
    >
      <button
        type="button"
        className={clsx("instrument-status", {
          "instrument-connected": Midi.activeInput(midi) !== undefined,
          "instrument-has-new": state.unseen.length > 0,
        })}
        {...Aria.expanded(state.open)}
        aria-haspopup="true"
        onClick={() => dispatch(actions.instrumentBadgeToggled())}
      >
        {InstrumentBadgeState.statusText(midi)}
        <NewMarker unseen={state.unseen} />
      </button>
      {state.open ? (
        <div className="instrument-menu">
          <MenuItems midi={midi} unseen={state.unseen} />
          <a className="button button-quiet" href="/settings">
            Instrument settings
          </a>
        </div>
      ) : null}
    </div>
  );

  /** While the menu is open, closes it once keyboard focus moves outside the badge. */
  function closeWhenFocusLeaves(event: FocusEvent<HTMLDivElement>) {
    const { relatedTarget } = event;
    const inside =
      relatedTarget instanceof Node &&
      event.currentTarget.contains(relatedTarget);
    if (!inside) dispatch(actions.instrumentBadgeFocusLeft());
  }
}

function NewMarker({ unseen }: { unseen: readonly Midi.Device[] }) {
  const [only] = unseen;
  if (only === undefined) return null;
  return (
    <span className="instrument-new">
      {unseen.length === 1 ? `New: ${only.name}` : `${unseen.length} new`}
    </span>
  );
}

function MenuItems({
  midi,
  unseen,
}: {
  midi: Midi.State;
  unseen: readonly Midi.Device[];
}) {
  if (midi.inputs.length === 0)
    return <p className="instrument-menu-empty">No MIDI input is connected.</p>;
  return midi.inputs.map((device) => (
    <InputButton
      key={device.id}
      activeId={midi.activeInputId}
      unseen={unseen}
      device={device}
    />
  ));
}

function InputButton({
  activeId,
  unseen,
  device,
}: {
  activeId: string | undefined;
  unseen: readonly Midi.Device[];
  device: Midi.Device;
}) {
  const dispatch = useAppDispatch();
  const isActive = activeId === device.id;
  return (
    <button
      type="button"
      className={clsx("button", { "button-selected": isActive })}
      {...Aria.pressed(isActive)}
      onClick={() => dispatch(actions.instrumentBadgeChosen(device))}
    >
      {device.name}
      {member(device, unseen) ? (
        <span className="instrument-new">New</span>
      ) : null}
    </button>
  );
}
