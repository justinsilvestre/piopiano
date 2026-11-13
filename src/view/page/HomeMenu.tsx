import type { Option } from "#state/page/homeMenu.ts";
import * as Aria from "#state/ui/aria.ts";

/** Shows the menu with the given element id, its button's label, and its options, open or closed. */
export function HomeMenu({
  config,
  options,
  isOpen,
}: {
  config: Readonly<{ id: string; label: string; onToggle: () => void }>;
  options: readonly Option[];
  isOpen: boolean;
}) {
  return (
    <div id={config.id} className="home-menu">
      <button
        type="button"
        className="home-menu-button"
        {...Aria.expanded(isOpen)}
        aria-haspopup="menu"
        onClick={config.onToggle}
      >
        {config.label}
        <span className="icon icon-chevron" aria-hidden="true" />
      </button>
      {isOpen ? (
        <div className="home-menu-list" role="menu">
          {options.map((option) => (
            <HomeMenuOption key={option.label} {...option} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function HomeMenuOption({ label, isChosen, onChoose }: Option) {
  return (
    <button
      type="button"
      className="home-menu-option"
      role="menuitemradio"
      aria-checked={isChosen}
      onClick={onChoose}
    >
      {label}
    </button>
  );
}
