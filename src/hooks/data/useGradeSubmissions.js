import useSWR from 'swr';

const useGradeSubmissions = (slug) => {
  const apiRoute = slug ? `/api/workspace/${slug}/grades` : null;
  const { data, error } = useSWR(apiRoute);
  return {
    ...data,
    isLoading: Boolean(apiRoute) && !error && !data,
    isError: error,
  };
};

export default useGradeSubmissions;
