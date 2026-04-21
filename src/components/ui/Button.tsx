import { forwardRef, type ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'cta' | 'ghost' | 'danger';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  block?: boolean;
  icon?: React.ReactNode;
}

const variantClass: Record<Variant, string> = {
  primary: 'k-btn',
  cta: 'k-btn k-btn--cta',
  ghost: 'k-btn k-btn--ghost',
  danger: 'k-btn k-btn--danger',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', block, icon, className = '', children, ...rest },
  ref,
) {
  const classes = [
    variantClass[variant],
    block ? 'k-btn--block' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button ref={ref} className={classes} {...rest}>
      {icon ? <span aria-hidden>{icon}</span> : null}
      <span>{children}</span>
    </button>
  );
});
