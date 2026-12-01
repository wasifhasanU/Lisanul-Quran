import { MAX_STRENGTH } from '../domain/srs.ts';

interface Props {
  strength: number;
  needsPractice?: boolean;
}

/** Five segments standing for the eight SRS boxes — readable at a glance. */
export function StrengthBar({ strength, needsPractice = false }: Props) {
  const segments = 5;
  const filled = Math.round((strength / MAX_STRENGTH) * segments);

  return (
    <div className="flex items-center gap-1" aria-label={`Strength ${strength} of ${MAX_STRENGTH}`}>
      {Array.from({ length: segments }, (_, i) => (
        <span
          key={i}
          className={`h-1.5 w-5 rounded-full ${
            i < filled ? (needsPractice ? 'bg-gold' : 'bg-green') : 'bg-line'
          }`}
        />
      ))}
    </div>
  );
}
