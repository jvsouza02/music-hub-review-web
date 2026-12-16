import { z } from 'zod';

const reviewScoreSchema = z.number().min(0).max(5).multipleOf(0.5);

export const createReviewSchema = z
  .object({
    track_mbid: z.string().uuid(),
    score: reviewScoreSchema,
    body: z.string().max(5000).nullable().optional(),
  })
  .strict();

export const updateReviewSchema = z
  .object({
    new_score_value: reviewScoreSchema.optional(),
    new_body: z.string().max(5000).nullable().optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.new_score_value !== undefined || data.new_body !== undefined,
    { message: 'Informe ao menos um campo para atualizar a avaliação.' },
  );

export const reviewIdSchema = z.string().uuid();

export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type UpdateReviewInput = z.infer<typeof updateReviewSchema>;
