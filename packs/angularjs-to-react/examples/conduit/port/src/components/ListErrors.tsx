/** `<list-errors errors="...">`: hidden (`ng-show`) while `errors` is undefined; one line per message, field name first (forms.06). */
export function ListErrors({ errors }: { errors?: Record<string, string[]> | unknown[] }) {
  const entries = errors && !Array.isArray(errors) ? Object.entries(errors) : [];
  return (
    <list-errors>
      <ul className={errors ? 'error-messages' : 'error-messages ng-hide'}>
        {'\n  '}
        {entries.map(([field, list]) => (
          <div key={field}>
            {'\n    '}
            {list.map((error, i) => (
              <li key={i}>{`\n      ${field} ${error}\n    `}</li>
            ))}
            {'\n  '}
          </div>
        ))}
        {'\n'}
      </ul>
      {'\n'}
    </list-errors>
  );
}
