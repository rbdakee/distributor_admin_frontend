/** Признак «нужно внимание»: minor-строка строго больше нуля (для подсветки «к сдаче»). */
export function isPositiveMinor(minor: string): boolean {
  const compact = (minor ?? '').trim().replace(/\s/g, '');
  if (!/^-?\d+$/.test(compact)) return false;
  try {
    return BigInt(compact) > 0n;
  } catch {
    return false;
  }
}

/** Признак расхождения: minor-строка ≠ '0' (учитывая знак и форматирование). */
export function isNonZeroMinor(minor: string): boolean {
  const compact = (minor ?? '').trim().replace(/\s/g, '');
  if (!/^-?\d+$/.test(compact)) return false;
  try {
    return BigInt(compact) !== 0n;
  } catch {
    return false;
  }
}
