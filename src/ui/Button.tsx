import type { ButtonHTMLAttributes } from 'react';

export type ButtonVariant = 'primary' | 'success' | 'danger' | 'gold' | 'purple' | 'outline' | 'ghost';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  block?: boolean;
  size?: 'm' | 's';
}

/** Chunky 3D button: sits on a darker edge and presses down when tapped. */
export function Button({ variant = 'primary', block, size = 'm', className = '', ...rest }: Props) {
  const cls = ['btn', `btn-${variant}`, block && 'btn-block', size === 's' && 'btn-s', className]
    .filter(Boolean)
    .join(' ');
  return <button type="button" className={cls} {...rest} />;
}
