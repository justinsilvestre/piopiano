import { equals } from "#core/equals.ts";

/**
 * Shows the drop-down with a visible label and the given options, each a label and the value it
 * stands for, in order.
 */
export function Choice<A>({
  label,
  options,
  selected,
  onChoose,
}: {
  label: string;
  options: readonly (readonly [string, A | undefined])[];
  selected: A | undefined;
  onChoose: (value: A | undefined) => void;
}) {
  const selectedIndex = options.reduce(
    (found, [, value], index) => (equals(value, selected) ? index : found),
    0,
  );
  return (
    <label>
      {label}
      <select
        value={String(selectedIndex)}
        onChange={(event) =>
          onChoose(options[Number(event.currentTarget.value)]?.[1])
        }
      >
        {options.map(([optionLabel], index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: options have no other identity
          <option key={index} value={String(index)}>
            {optionLabel}
          </option>
        ))}
      </select>
    </label>
  );
}
