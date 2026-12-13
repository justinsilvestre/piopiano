/** The "Add pieces" button, which opens the file picker for MusicXML files. */
export function AddPiecesButton({ onPress }: { onPress: () => void }) {
  return (
    <button type="button" className="button button-primary" onClick={onPress}>
      Add pieces
    </button>
  );
}
