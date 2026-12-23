import { cx } from '../lib/format'

/** The FoodRescue mark: a bowl with a leaf growing out of it (food that gets a second life). */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cx('size-9', className)} aria-hidden focusable="false">
      <rect width="40" height="40" rx="11" fill="#3b1235" />
      <path d="M20 20.5c-.1-6.4 3.6-10.6 10-11.4-.2 6.5-3.9 10.6-10 11.4z" fill="#47b87d" />
      <path d="M20 20.5c-.3-4.4-3-7.3-7.4-7.8 0 4.5 2.9 7.4 7.4 7.8z" fill="#7ed3a4" />
      <path d="M8.5 21.5h23a11.5 10 0 0 1-23 0z" fill="#ffc22e" />
      <path d="M14 31.5h12" stroke="#ffc22e" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <span className={cx('inline-flex items-center gap-2.5', className)}>
      <LogoMark />
      <span className={cx('font-display text-2xl leading-none font-extrabold', light ? 'text-white' : 'text-plum-900')}>
        Food<span className={light ? 'text-turmeric-400' : 'text-tomato-600'}>Rescue</span>
      </span>
    </span>
  )
}
