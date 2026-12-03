'use client';

import { useId } from 'react';

type ReviewScoreInputProps = {
  name: string;
  value: number;
  onChange: (score: number) => void;
  onBlur: () => void;
  disabled?: boolean;
  error?: string;
};

const scoreOptions = Array.from(
  { length: 11 },
  (_, index) => index * 0.5,
);

function formatScore(score: number): string {
  return score.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

export function ReviewScoreInput({
  name,
  value,
  onChange,
  onBlur,
  disabled = false,
  error,
}: ReviewScoreInputProps) {
  const id = useId();

  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;

  const describedBy = error
    ? `${descriptionId} ${errorId}`
    : descriptionId;

  return (
    <fieldset
      disabled={disabled}
      aria-describedby={describedBy}
      className="space-y-3"
    >
      <legend className="text-sm font-medium">
        Sua nota
      </legend>

      <p
        id={descriptionId}
        className="text-sm text-muted-foreground"
      >
        Escolha uma nota entre 0 e 5, em intervalos de 0,5.
      </p>

      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
        {scoreOptions.map((score) => {
          const formattedScore = formatScore(score);

          const inputId = `${id}-score-${String(score).replace('.', '-')}`;

          return (
            <label
              key={score}
              htmlFor={inputId}
              className="cursor-pointer"
            >
              <input
                id={inputId}
                type="radio"
                name={name}
                value={score}
                checked={value === score}
                required
                onChange={() => onChange(score)}
                onBlur={onBlur}
                aria-label={`Nota ${formattedScore} de 5`}
                aria-describedby={describedBy}
                className="peer sr-only"
              />

              <span
                className="
                  flex min-h-10 min-w-12 items-center justify-center
                  rounded-lg border border-input bg-background
                  px-3 text-sm font-medium text-foreground
                  transition-colors hover:bg-muted
                  peer-checked:border-primary
                  peer-checked:bg-primary
                  peer-checked:text-primary-foreground
                  peer-focus-visible:outline-none
                  peer-focus-visible:ring-2
                  peer-focus-visible:ring-primary
                  peer-focus-visible:ring-offset-2
                  peer-focus-visible:ring-offset-background
                  peer-disabled:cursor-not-allowed
                  peer-disabled:opacity-50
                "
              >
                {formattedScore}
              </span>
            </label>
          );
        })}
      </div>

      {error && (
        <p
          id={errorId}
          role="alert"
          className="text-sm text-destructive"
        >
          {error}
        </p>
      )}
    </fieldset>
  );
}