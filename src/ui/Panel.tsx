import type { ReactNode } from 'react';
import s from './ui.module.css';

export function Panel({ children, className = '', as: Tag = 'section', ...rest }: { children: ReactNode; className?: string; as?: 'section' | 'div' | 'aside'; id?: string; 'aria-label'?: string }) {
  return (
    <Tag className={`${s.panel} ${className}`} {...rest}>
      {children}
    </Tag>
  );
}
