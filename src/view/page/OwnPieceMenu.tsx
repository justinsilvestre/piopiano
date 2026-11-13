import { menuId } from "#state/page/ownPieceMenu.ts";
import * as Aria from "#state/ui/aria.ts";

/** The ⋯ menu of one of the user's own pieces, with its Edit details and Delete actions. */
export function OwnPieceMenu({
  id,
  title,
  isOpen,
  onToggle,
  onEdit,
  onDelete,
}: {
  id: string;
  title: string;
  isOpen: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div id={menuId(id)} className="own-menu">
      <button
        type="button"
        className="own-menu-button"
        aria-label={`Actions for ${title}`}
        aria-haspopup="menu"
        {...Aria.expanded(isOpen)}
        onClick={onToggle}
      >
        ⋯
      </button>
      {isOpen ? (
        <div
          className="own-menu-list"
          role="menu"
          aria-label={`Actions for ${title}`}
        >
          <OwnPieceMenuItem label="Edit details" onClick={onEdit} />
          <OwnPieceMenuItem label="Delete" onClick={onDelete} />
        </div>
      ) : null}
    </div>
  );
}

function OwnPieceMenuItem({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="own-menu-item"
      role="menuitem"
      onClick={onClick}
    >
      {label}
    </button>
  );
}
