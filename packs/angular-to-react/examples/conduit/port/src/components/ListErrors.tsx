import type { Errors } from '../api';

// shared/components/list-errors: `${key} ${value}` per entry; the <ul> is always there (an empty array is truthy in the template).
export default function ListErrors({ errors }: { errors: Errors | null }) {
  const list = errors ? Object.keys(errors.errors || {}).map((key) => `${key} ${errors.errors[key]}`) : [];
  return (
    <app-list-errors>
      <ul className="error-messages">
        {list.map((e) => (
          <li key={e}>{e}</li>
        ))}
      </ul>
    </app-list-errors>
  );
}
