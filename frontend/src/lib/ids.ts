/** Small helpers for generating identifiers. */
export function uid(prefix = ''): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 20)
      : Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
  return prefix ? `${prefix}_${random}` : random;
}

export function createRow(partial: Partial<{ key: string; value: string; description: string; enabled: boolean }> = {}) {
  return {
    id: uid('row'),
    key: partial.key ?? '',
    value: partial.value ?? '',
    description: partial.description ?? '',
    enabled: partial.enabled ?? true,
  };
}
