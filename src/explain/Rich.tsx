import { Fragment } from 'react';
import { F } from './math';

/** Текст с формулами внутри $…$. */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/\$([^$]+)\$/g);
  // Знак препинания сразу после формулы не должен уезжать на новую строку один.
  const tail = (i: number) => (parts[i + 1] ?? '').match(/^[.,;:!?)»]+/)?.[0] ?? '';
  return (
    <>
      {parts.map((p, i) => {
        if (i % 2) {
          const punct = tail(i);
          return punct ? (
            <span key={i} className="nowrap">
              <F tex={p} />
              {punct}
            </span>
          ) : (
            <F key={i} tex={p} />
          );
        }
        return <Fragment key={i}>{i > 0 ? p.slice(tail(i - 1).length) : p}</Fragment>;
      })}
    </>
  );
}
