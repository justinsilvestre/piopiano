/**
 * The end of a list shown a page at a time: a "Show more" button beside how much of the list is shown, as in "Showing 6 of 10 pieces".
 * Nothing shows once the whole list does.
 *
 * `plural` names what the list holds, as in "pieces" or "collections".
 */
export function ShowMore({
  onPress,
  plural,
  shown,
  total,
}: {
  onPress: () => void;
  plural: string;
  shown: number;
  total: number;
}) {
  if (total <= shown) return null;
  return (
    <div className="show-more">
      <button type="button" className="button" onClick={onPress}>
        Show more
      </button>
      <span className="show-more-count">
        {`Showing ${shown} of ${total} ${plural}`}
      </span>
    </div>
  );
}
