function cx(...values) {
  return values.filter(Boolean).join(' ');
}

const sizeMap = {
  xs: {
    mark: 'h-8 w-8 p-[2px]',
    gap: 'gap-2',
    title: 'text-base',
    subtitle: 'text-[10px]',
  },
  sm: {
    mark: 'h-9 w-9 p-[2px]',
    gap: 'gap-2.5',
    title: 'text-lg',
    subtitle: 'text-[11px]',
  },
  md: {
    mark: 'h-10 w-10 p-[3px]',
    gap: 'gap-3',
    title: 'text-xl',
    subtitle: 'text-xs',
  },
  lg: {
    mark: 'h-14 w-14 p-[4px]',
    gap: 'gap-3.5',
    title: 'text-2xl',
    subtitle: 'text-sm',
  },
  xl: {
    mark: 'h-16 w-16 p-[4px]',
    gap: 'gap-4',
    title: 'text-3xl',
    subtitle: 'text-sm',
  },
};

const logoSrc = `${process.env.PUBLIC_URL}/noteflow.png`;

export function BrandMark({ size = 'md', className = '', alt = 'NoteFlow AI logo' }) {
  const styles = sizeMap[size] || sizeMap.md;

  return (
    <div
      className={cx(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-[28%] bg-white/95 ring-1 ring-primary/10 shadow-[0_18px_40px_rgba(70,72,212,0.14)]',
        styles.mark,
        className
      )}
    >
      <img src={logoSrc} alt={alt} className="h-full w-full rounded-[24%] object-cover" />
    </div>
  );
}

export default function BrandLogo({
  size = 'md',
  name = 'NoteFlow',
  subtitle = '',
  showText = true,
  className = '',
  textClassName = '',
}) {
  const styles = sizeMap[size] || sizeMap.md;

  return (
    <div className={cx('flex items-center', styles.gap, className)}>
      <BrandMark size={size} alt={`${name} logo`} />
      {showText ? (
        <div className={cx('min-w-0', textClassName)}>
          <div className={cx('font-display font-bold tracking-tight text-on-surface leading-none', styles.title)}>
            {name}
          </div>
          {subtitle ? (
            <div className={cx('mt-1 text-on-surface-variant leading-none', styles.subtitle)}>
              {subtitle}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
