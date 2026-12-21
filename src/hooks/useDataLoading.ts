import { useState, useEffect } from 'react';

interface UseDataLoadingReturn<T> {
  data: T | null;
  loading: boolean;
  error: Error | null;
  refetch: () => void;
}

const useDataLoading = <T,>(
  fetchData: () => Promise<T>,
  deps: React.DependencyList = []
): UseDataLoadingReturn<T> => {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<Error | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const result = await fetchData();
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('An error occurred'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, deps);

  return { data, loading, error, refetch: loadData };
};

export default useDataLoading;