export function asList<T>(
  data: T[] | { data?: T[]; total?: number } | null | undefined,
): { data: T[]; total: number } {
  if (Array.isArray(data)) {
    return { data, total: data.length };
  }
  return {
    data: data?.data ?? [],
    total: typeof data?.total === 'number' ? data.total : data?.data?.length ?? 0,
  };
}
