interface Props {
  tone: 'warn' | 'info';
  children: React.ReactNode;
}

export function Banner({ tone, children }: Props) {
  return (
    <div
      role="status"
      className={`mx-4 mb-3 rounded-2xl px-4 py-2.5 text-xs leading-snug ${
        tone === 'warn' ? 'bg-gold-soft text-ink' : 'bg-green-soft text-ink'
      }`}
    >
      {children}
    </div>
  );
}
