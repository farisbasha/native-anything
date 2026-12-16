import React from 'react';

import { Li, Txt, Ul } from '../html';

// components/common/ListErrors.tsx. An empty list draws nothing (its margins collapse away).
export function ListErrors({ errors }: { errors?: string[] }) {
  if (!errors?.length) return null;
  return (
    <Ul style={{ marginVertical: 16 }}>
      {errors.map((e, i) => (
        <Li key={`${i}-${e}`}>
          <Txt>{e}</Txt>
        </Li>
      ))}
    </Ul>
  );
}
