/** Normalize to exactly 12 digits, or return null if invalid. */
export function normalizeRationCard(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  if (digits.length !== 12) return null;
  return digits;
}

export const RATION_CARD_ERROR = 'Ration Card must be exactly 12 digits';
