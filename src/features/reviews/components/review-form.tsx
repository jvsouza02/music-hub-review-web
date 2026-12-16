'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { ReviewScoreInput } from '@/features/reviews/components/review-score-input';
import { ReviewActions } from '@/features/reviews/components/review-actions';
import { useMyTrackReview } from '@/features/reviews/hooks/use-my-track-review';
import type { ReviewTrackSummary } from '@/features/reviews/types';
import { ReviewApiError } from '@/features/reviews/api/client';

import {
  useCreateReviewMutation,
  useReviewMutationsPending,
} from '@/features/reviews/hooks/use-review-mutations';

import {
  createReviewSchema,
  type CreateReviewInput,
} from '@/features/reviews/schemas/review.schema';

type ReviewFormProps = {
  trackMbid: string;
  trackId: string | null;
  currentUserId: string | null;
  trackSummary: ReviewTrackSummary;
};

type Feedback = {
  type: 'error';
  message: string;
  showLoginLink?: boolean;
};

export function ReviewForm(props: ReviewFormProps) {
  const myReviewQuery = useMyTrackReview(
    props.trackId,
    props.currentUserId,
  );

  if (props.currentUserId && !props.trackId) {
    return (
      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
        <h2 className="text-xl font-semibold">Sua avaliação</h2>
        <p role="alert" className="mt-2 text-sm text-destructive">
          Não foi possível identificar esta faixa para verificar sua avaliação.
        </p>
      </section>
    );
  }

  if (props.currentUserId && myReviewQuery.isPending) {
    return (
      <section
        className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6"
        role="status"
      >
        <h2 className="text-xl font-semibold">Sua avaliação</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Verificando se você já avaliou esta faixa...
        </p>
      </section>
    );
  }

  if (props.currentUserId && myReviewQuery.isError && !myReviewQuery.data) {
    return (
      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
        <h2 className="text-xl font-semibold">Sua avaliação</h2>
        <p role="alert" className="mt-2 text-sm text-destructive">
          Não foi possível verificar se você já avaliou esta faixa. Por segurança, o formulário de criação ficará indisponível até confirmar essa informação.
        </p>
        <button
          type="button"
          onClick={() => void myReviewQuery.refetch()}
          className="mt-4 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
        >
          Tentar novamente
        </button>
      </section>
    );
  }

  if (props.currentUserId && myReviewQuery.data) {
    return (
      <section className="rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold">Sua avaliação</h2>
          <p className="text-sm text-muted-foreground">
            Você já publicou uma avaliação para esta faixa. É possível editá-la ou excluí-la abaixo.
          </p>
        </div>
        <ReviewActions
          trackId={props.trackId ?? myReviewQuery.data.track_id}
          reviewId={myReviewQuery.data.id}
          currentUserId={props.currentUserId}
          score={myReviewQuery.data.score}
          body={myReviewQuery.data.body}
        />
      </section>
    );
  }

  return <ReviewFormFields key={props.trackMbid} {...props} />;
}

function ReviewFormFields({
  trackMbid,
  trackId,
  currentUserId,
  trackSummary,
}: ReviewFormProps) {
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const router = useRouter();

  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateReviewInput>({
    resolver: zodResolver(createReviewSchema),
    defaultValues: {
      track_mbid: trackMbid,
      score: 3,
      body: '',
    },
  });

  const bodyValue =
    useWatch({
      control,
      name: 'body',
    }) ?? '';

  const createMutation = useCreateReviewMutation(
    trackId,
    currentUserId,
    trackSummary,
  );
  const isMutationPending = useReviewMutationsPending(trackId);

  async function onSubmit(values: CreateReviewInput) {
    setFeedback(null);

    try {
      await createMutation.mutateAsync({
        track_mbid: values.track_mbid,
        score: values.score,
        body: values.body?.trim() || null,
      });

      // The mutation success handler updates the user's private review query,
      // replacing this form with the edit/delete controls. Refresh the server
      // page to update aggregate metadata without unmounting on optimistic state.
      router.refresh();
    } catch (error) {
      if (error instanceof ReviewApiError && error.status === 401) {
        setFeedback({
          type: 'error',
          message:
            'Você precisa entrar na sua conta para publicar uma avaliação.',
          showLoginLink: true,
        });
        return;
      }

      if (error instanceof ReviewApiError && error.status === 422) {
        setFeedback({
          type: 'error',
          message:
            'Os dados da avaliação são inválidos. Verifique a nota e tente novamente.',
        });
        return;
      }

      if (error instanceof ReviewApiError && error.status === 429) {
        setFeedback({
          type: 'error',
          message:
            'Muitas tentativas em sequência. Aguarde um pouco antes de tentar novamente.',
        });
        return;
      }

      setFeedback({
        type: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'Ocorreu um erro ao publicar sua avaliação.',
      });
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
      <div className="mb-6 space-y-1">
        <h2 className="text-xl font-semibold">Avalie esta faixa</h2>

        <p className="text-sm text-muted-foreground">
          Compartilhe sua opinião e atribua uma nota de 0 a 5.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <input type="hidden" {...register('track_mbid')} />

        {errors.track_mbid && (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível identificar a faixa que será avaliada.
          </p>
        )}

        <div className="space-y-2">
          <Controller
            control={control}
            name="score"
            render={({ field }) => (
              <ReviewScoreInput
                name={field.name}
                value={field.value}
                onChange={(score) => field.onChange(score)}
                onBlur={field.onBlur}
                disabled={isSubmitting || isMutationPending}
                error={
                  errors.score
                    ? 'Selecione uma nota entre 0 e 5, em intervalos de 0,5.'
                    : undefined
                }
              />
            )}
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="review-body" className="text-sm font-medium">
            Sua opinião (opcional)
          </label>

          <textarea
            id="review-body"
            {...register('body')}
            maxLength={5000}
            rows={6}
            placeholder="O que você achou dessa faixa?"
            aria-invalid={Boolean(errors.body)}
            className="w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />

          <div className="flex justify-between gap-4">
            {errors.body ? (
              <p role="alert" className="text-sm text-destructive">
                O texto deve ter no máximo 5.000 caracteres.
              </p>
            ) : (
              <span className="text-sm text-muted-foreground">
                O texto da avaliação não é obrigatório.
              </span>
            )}

            <span className="shrink-0 text-sm text-muted-foreground">
              {bodyValue.length.toLocaleString('pt-BR')} / 5.000
            </span>
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting || isMutationPending}
          className="inline-flex items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting || isMutationPending
            ? 'Publicando...'
            : 'Publicar avaliação'}
        </button>

        {feedback && (
          <div
            role="alert"
            className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
          >
            <p>{feedback.message}</p>

            {feedback.showLoginLink && (
              <Link
                href="/login"
                className="mt-2 inline-block font-semibold underline underline-offset-4"
              >
                Entrar na minha conta
              </Link>
            )}
          </div>
        )}
      </form>
    </section>
  );
}
