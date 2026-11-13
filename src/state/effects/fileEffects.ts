/** Opening files the user picks, and offering files to save. */
import type { Declared } from "#state/library/declared.ts";
import type * as Piece from "#state/library/piece.ts";

export type FileEffects = {
  /** Asks the user for score files and reads them, giving nothing when the user cancels. */
  pickScores(): Promise<PickedFiles>;
  /** Asks the user for a bundle file and reads its text, or `undefined` when the user cancels. */
  pickBundle(): Promise<string | undefined>;
  /** Offers text to the user as a file to save. */
  downloadFile(name: string, text: string): void;
  /** Reads the text a MusicXML score declares about itself. */
  readDeclarations(musicXml: string): Promise<Declared>;
};

/** The scores read from the files the user picked, and the files that could not be read, each with the reason. */
export type PickedFiles = Readonly<{
  scores: readonly PickedScore[];
  rejections: readonly Readonly<{ name: string; reason: string }>[];
}>;

export type PickedScore = Readonly<{
  name: string;
  musicXml: string;
  declared: Declared;
}>;

export type FileEffect =
  | Readonly<{ type: "pickScores" }>
  | Readonly<{ type: "pickBundle" }>
  | Readonly<{ type: "downloadFile"; name: string; text: string }>
  | Readonly<{ type: "readDeclarations"; pieceId: string; musicXml: string }>;

export const pickScores = () =>
  ({ type: "pickScores" }) as const satisfies FileEffect;

export const pickBundle = () =>
  ({ type: "pickBundle" }) as const satisfies FileEffect;

export const downloadFile = (name: string, text: string) =>
  ({ type: "downloadFile", name, text }) as const satisfies FileEffect;

/** Reads the text a stored score declares about itself. */
export const readDeclarations = (piece: Piece.Piece) =>
  ({
    type: "readDeclarations",
    pieceId: piece.id,
    musicXml: piece.musicXml,
  }) as const satisfies FileEffect;
