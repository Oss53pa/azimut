import { type JSX, type ReactNode } from 'react';
import { SPACE, TEXT } from '../../components/ui/tokens.js';

type NoteProps = {
  readonly children: ReactNode;
};

/** A quiet editorial note: what the screen does not claim (F16). */
export function Note({ children }: NoteProps): JSX.Element {
  return (
    <p style={{
      margin: `${String(SPACE.md)}px 0 0`,
      fontSize: TEXT.micro,
      lineHeight: 1.5,
      color: 'var(--text-muted)',
      maxWidth: '68ch',
    }}>
      {children}
    </p>
  );
}
