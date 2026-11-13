import { z } from "zod";
import { maybe, parse } from "#core/schema.ts";
import { actions } from "#state/app/appAction.ts";
import type { EffectRunners } from "#state/app/effectRunner.ts";
import type {
  BuiltInEffect,
  ShippedGrades,
} from "#state/effects/builtInEffects.ts";
import { describeError, orUndecodable } from "#state/effects/effectResults.ts";
import * as BuiltIn from "#state/library/builtIn.ts";
import * as Collection from "#state/library/collection.ts";
import * as ExerciseIndex from "#state/sightReading/exerciseIndex.ts";
import * as PieceGrade from "#state/sightReading/pieceGrade.ts";

export const builtInEffectRunners = {
  listBuiltIns: (_effect, { effects, dispatch }) => {
    effects.listBuiltIns().then(
      (listing) => {
        const decoded = parse(listingSchema, listing);
        dispatch(
          orUndecodable(decoded, ({ entries, collections, grades }) =>
            actions.builtInsListed(entries, collections, grades),
          ),
        );
      },
      (error) => dispatch(actions.builtInsListFailed(describeError(error))),
    );
  },
  readBuiltInIndex: (_effect, { effects, dispatch }) => {
    effects.readBuiltInIndex().then(
      (index) => {
        const decoded = parse(ExerciseIndex.shippedSchema, index);
        dispatch(orUndecodable(decoded, actions.builtInIndexRead));
      },
      () => dispatch(actions.builtInIndexFailed()),
    );
  },
  loadBuiltIn: ({ pieceId, file }, { effects, dispatch }) => {
    effects.loadBuiltIn(file).then(
      (musicXml) => dispatch(actions.builtInLoaded(pieceId, musicXml)),
      (error) =>
        dispatch(actions.builtInLoadFailed(pieceId, describeError(error))),
    );
  },
} satisfies EffectRunners<BuiltInEffect>;

const shippedGradesSchema = z.object({
  analyserVersion: z.int(),
  grades: z
    .record(z.string(), PieceGrade.schema)
    .transform((grades) => new Map(Object.entries(grades))),
}) satisfies z.ZodType<ShippedGrades>;

// Shipped grades that cannot be read are left out, so that the built-in pieces are analysed on the device instead.
const listingSchema = z.object({
  entries: BuiltIn.manifestSchema,
  collections: z.array(Collection.schema),
  grades: maybe(shippedGradesSchema),
});
