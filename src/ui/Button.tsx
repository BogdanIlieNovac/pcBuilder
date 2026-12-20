import type { ReactNode } from 'react';
import s from './ui.module.css';

type Common = { children: ReactNode; variant?: 'primary' | 'ghost'; size?: 'normal' | 'small'; className?: string };

const cls = ({ variant = 'primary', size = 'normal', className = '' }: Common) =>
  [s.button, variant === 'ghost' ? s.ghost : '', size === 'small' ? s.small : '', className].join(' ');

export function Button(props: Common & { onClick?: () => void; type?: 'button' | 'submit'; 'aria-label'?: string; title?: string }) {
  const { children, onClick, type = 'button', ...rest } = props;
  return (
    <button type={type} className={cls(props)} onClick={onClick} aria-label={rest['aria-label']} title={rest.title}>
      {children}
    </button>
  );
}

/** A link styled as a button (navigation between screens). */
export function ButtonLink(props: Common & { href: string }) {
  return (
    <a className={cls(props)} href={props.href}>
      {props.children}
    </a>
  );
}
