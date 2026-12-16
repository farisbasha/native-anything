// utils/use-async.ts: `active` ref -> state; a 401 clears the stored user and goes to /login.
import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FetchError } from '../services/api';
import { useUserStore } from '../store/user';

export default function useAsync<A extends unknown[], R>(fn: (...args: A) => Promise<R>) {
  const [active, setActive] = useState(false);
  const navigate = useNavigate();
  const run = useCallback(
    async (...args: A): Promise<R> => {
      setActive(true);
      try {
        return await fn(...args);
      } catch (error) {
        if (error instanceof FetchError && error.status === 401) {
          useUserStore.getState().updateUser(null);
          navigate('/login');
          throw new Error('Unauthorized or token expired');
        }
        throw error;
      } finally {
        setActive(false);
      }
    },
    [fn, navigate],
  );
  return { active, run };
}
