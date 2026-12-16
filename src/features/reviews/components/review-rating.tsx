import { Star } from 'lucide-react';

type ReviewRatingProps = {
  score: number;
  className?: string;
};

function formatScore(score: number): string {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(score);
}

export function ReviewRating({ score, className = '' }: ReviewRatingProps) {
  const normalizedScore = Number.isFinite(score)
    ? Math.min(5, Math.max(0, Math.round(score * 2) / 2))
    : 0;
  const formattedScore = formatScore(normalizedScore);

  return (
    <span
      role="img"
      aria-label={`Nota ${formattedScore} de 5`}
      className={`inline-flex items-center gap-2 whitespace-nowrap ${className}`.trim()}
    >
      <span aria-hidden="true" className="inline-flex items-center gap-0.5">
        {Array.from({ length: 5 }, (_, index) => {
          const fill = Math.min(1, Math.max(0, normalizedScore - index));
          const fillWidthClass = fill === 0.5 ? 'w-1/2' : 'w-full';
          const fillState = fill === 1 ? 'full' : fill === 0.5 ? 'half' : 'empty';

          return (
            <span
              key={index}
              data-star-fill={fillState}
              className="relative inline-flex size-4 shrink-0"
            >
              <Star
                aria-hidden="true"
                className="size-4 text-muted-foreground/45"
                strokeWidth={1.8}
              />
              {fill > 0 && (
                <span className={`absolute inset-y-0 left-0 overflow-hidden ${fillWidthClass}`}>
                  <Star
                    aria-hidden="true"
                    className="size-4 max-w-none shrink-0 fill-current text-amber-500 dark:text-amber-400"
                    strokeWidth={1.8}
                  />
                </span>
              )}
            </span>
          );
        })}
      </span>
      <span aria-hidden="true" className="text-sm font-semibold">
        {formattedScore} / 5
      </span>
    </span>
  );
}
