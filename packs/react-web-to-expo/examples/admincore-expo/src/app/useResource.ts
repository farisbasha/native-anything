import { useCallback, useEffect, useState } from 'react';
export function useResource<T>(loader: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((value) => value + 1), []);
  useEffect(() => {
    let current = true;
    setLoading(true);
    setError(null);
    void loader()
      .then(
        (value) => {
          if (current) setData(value);
        },
        (issue) => {
          if (current) setError(issue);
        },
      )
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [loader, revision]);
  return { data, error, loading, reload };
}
