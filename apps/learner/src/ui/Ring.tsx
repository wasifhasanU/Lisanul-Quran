import { motion } from 'motion/react';

interface Props {
  /** 0..1 */
  progress: number;
  size?: number;
  label?: string;
  sublabel?: string;
}

/** The daily-goal ring. */
export function Ring({ progress, size = 64, label, sublabel }: Props) {
  const stroke = Math.max(5, size * 0.1);
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(1, Math.max(0, progress));

  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--c-line)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--c-gold)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference * (1 - clamped) }}
          transition={{ type: 'spring', stiffness: 90, damping: 20 }}
        />
      </svg>
      <div className="absolute text-center leading-none">
        {label && <div className="text-sm font-bold">{label}</div>}
        {sublabel && <div className="mt-0.5 text-[10px] text-muted">{sublabel}</div>}
      </div>
    </div>
  );
}
