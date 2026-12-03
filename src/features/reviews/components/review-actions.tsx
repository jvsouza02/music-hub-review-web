'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { ReviewScoreInput } from '@/features/reviews/components/review-score-input';

import {
  updateReviewSchema,
  type UpdateReviewInput,
} from '@/features/reviews/schemas/review.schema';

import {
  getCsrfToken,
  getResponseMessage,
} from '@/features/reviews/api/client';

type ReviewActionsProps = {
  reviewId: string;
  score: number;
  body: string | null;
};

type Feedback = {
  type: 'success' | 'error';
  message: string;
};

export function ReviewActions({
  reviewId,
  score,
  body,
}: ReviewActionsProps) {
  const router = useRouter();

  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<UpdateReviewInput>({
    resolver: zodResolver(updateReviewSchema),
    defaultValues: {
      new_score_value: score,
      new_body: body ?? '',
    },
  });

  const bodyValue =
    useWatch({
      control,
      name: 'new_body',
    }) ?? '';

  function startEditing() {
    setFeedback(null);

    reset({
      new_score_value: score,
      new_body: body ?? '',
    });

    setIsEditing(true);
  }

  function cancelEditing() {
    reset({
      new_score_value: score,
      new_body: body ?? '',
    });

    setIsEditing(false);
    setFeedback(null);
  }

  async function onSubmit(values: UpdateReviewInput) {
    setFeedback(null);

    try {
      const csrfToken = await getCsrfToken();

      const response = await fetch(
        `/api/reviews/${encodeURIComponent(reviewId)}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrfToken,
          },
          body: JSON.stringify({
            new_score_value: values.new_score_value ?? score,
            new_body: values.new_body?.trim() ?? '',
          }),
          cache: 'no-store',
          credentials: 'same-origin',
        },
      );

      if (!response.ok) {
        const message = await getResponseMessage(response);

        setFeedback({
          type: 'error',
          message:
            message ??
            `Não foi possível atualizar sua avaliação (HTTP ${response.status}).`,
        });

        return;
      }

      setIsEditing(false);

      setFeedback({
        type: 'success',
        message: 'Sua avaliação foi atualizada com sucesso!',
      });

      router.refresh();
    } catch (error) {
      setFeedback({
        type: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'Ocorreu um erro ao atualizar sua avaliação.',
      });
    }
  }

  async function handleDelete() {
    const confirmed = window.confirm(
      'Deseja excluir sua avaliação? Ela será removida da comunidade, mas seu registro histórico será preservado.',
    );

    if (!confirmed) {
      return;
    }

    setFeedback(null);
    setIsDeleting(true);

    try {
      const csrfToken = await getCsrfToken();

      const response = await fetch(
        `/api/reviews/${encodeURIComponent(reviewId)}`,
        {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrfToken,
          },
          cache: 'no-store',
          credentials: 'same-origin',
        },
      );

      if (!response.ok) {
        const message = await getResponseMessage(response);

        setFeedback({
          type: 'error',
          message:
            message ??
            `Não foi possível excluir sua avaliação (HTTP ${response.status}).`,
        });

        return;
      }

      router.refresh();
    } catch (error) {
      setFeedback({
        type: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'Ocorreu um erro ao excluir sua avaliação.',
      });
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="mt-4 border-t border-border pt-4">
      {isEditing ? (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-4"
        >
          <h3 className="text-sm font-semibold">
            Editar avaliação
          </h3>

          <Controller
            control={control}
            name="new_score_value"
            render={({ field }) => (
              <ReviewScoreInput
                name={field.name}
                value={field.value ?? score}
                onChange={field.onChange}
                onBlur={field.onBlur}
                disabled={isSubmitting}
                error={
                  errors.new_score_value
                    ? 'Selecione uma nota entre 0 e 5, em intervalos de 0,5.'
                    : undefined
                }
              />
            )}
          />

          <div className="space-y-2">
            <label
              htmlFor={`review-edit-body-${reviewId}`}
              className="text-sm font-medium"
            >
              Sua opinião (opcional)
            </label>

            <textarea
              id={`review-edit-body-${reviewId}`}
              {...register('new_body')}
              maxLength={5000}
              rows={5}
              placeholder="Atualize sua opinião sobre esta faixa..."
              aria-invalid={Boolean(errors.new_body)}
              className="w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />

            <div className="flex justify-between gap-4">
              {errors.new_body ? (
                <p
                  role="alert"
                  className="text-sm text-destructive"
                >
                  O texto deve ter no máximo 5.000 caracteres.
                </p>
              ) : (
                <span className="text-sm text-muted-foreground">
                  O comentário é opcional.
                </span>
              )}

              <span className="shrink-0 text-sm text-muted-foreground">
                {bodyValue.length.toLocaleString('pt-BR')} / 5.000
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting
                ? 'Salvando...'
                : 'Salvar alterações'}
            </button>

            <button
              type="button"
              onClick={cancelEditing}
              disabled={isSubmitting}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-60"
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={startEditing}
            disabled={isDeleting}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
          >
            Editar avaliação
          </button>

          <button
            type="button"
            onClick={handleDelete}
            disabled={isDeleting}
            className="rounded-lg border border-destructive/40 px-4 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDeleting
              ? 'Excluindo...'
              : 'Excluir avaliação'}
          </button>
        </div>
      )}

      {feedback && (
        <p
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`mt-3 text-sm ${
            feedback.type === 'success'
              ? 'text-green-700 dark:text-green-400'
              : 'text-destructive'
          }`}
        >
          {feedback.message}
        </p>
      )}
    </div>
  );
}