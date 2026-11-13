/** A list of levels to start training at, each a button with the level's name and a one-line description. */

export type Choice = Readonly<{
  level: number;
  name: string;
  description: string;
}>;
