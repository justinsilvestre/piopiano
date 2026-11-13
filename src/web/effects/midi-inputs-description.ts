export type ListedInput = Pick<
  MIDIInput,
  "id" | "name" | "state" | "connection"
> & { onmidimessage: unknown };

/** An input the app attached its message handler to, and the handler it attached. */
export type InputAttachment = { port: ListedInput; handler: unknown };

/**
 * Describes each MIDI input the browser lists and whether it still carries the app's message handler.
 * This shows whether a browser replaced or detached an input without reporting a change.
 */
export function describeMidiInputs(
  listed: ListedInput[],
  attached: ReadonlyMap<string, InputAttachment>,
  activeInputId: string | undefined,
): string[] {
  const described = listed.map((input) =>
    describeInput(input, attached.get(input.id), activeInputId),
  );
  const unlisted = [...attached.keys()]
    .filter((id) => !listed.some((input) => input.id === id))
    .map((id) => `${id}: no longer listed`);
  return [...described, ...unlisted];
}

function describeInput(
  input: ListedInput,
  attachment: InputAttachment | undefined,
  activeInputId: string | undefined,
): string {
  const listening = input.id === activeInputId ? ", listening" : "";
  const object = attachment?.port === input ? "same object" : "new object";
  const handler =
    attachment && input.onmidimessage === attachment.handler
      ? "handler attached"
      : "handler missing";
  return `${input.name} (${input.id}) ${input.state} ${input.connection}${listening}: ${object}, ${handler}`;
}
