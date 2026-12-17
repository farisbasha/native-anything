import { useState } from 'react';

import { modelValue } from '../format';

/**
 * An input bound like `ng-model="$ctrl.formData.<name>"`: what is typed stays in the field, the model gets the value AngularJS
 * would write (trimmed text, `undefined` for an invalid e-mail), and the model object starts without the key (forms.01).
 */
export function Field({
  type,
  className,
  placeholder,
  initial,
  onModel,
}: {
  type: 'text' | 'email' | 'password';
  className: string;
  placeholder: string;
  initial?: string | null;
  onModel: (v: string | undefined) => void;
}) {
  const [shown, setShown] = useState(initial ?? '');
  return (
    <input
      className={className}
      type={type}
      placeholder={placeholder}
      value={shown}
      onChange={(e) => {
        setShown(e.target.value);
        onModel(modelValue(type, e.target.value));
      }}
    />
  );
}
