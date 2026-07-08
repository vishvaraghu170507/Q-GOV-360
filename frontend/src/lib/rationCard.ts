/** Keep only digits, max 12 characters. */
export function formatRationCardInput(value: string): string {
  return value.replace(/\D/g, '').slice(0, 12);
}

export function isValidRationCard(value: string): boolean {
  return /^\d{12}$/.test(value.replace(/\D/g, ''));
}

export const RATION_CARD_HINT = 'Enter 12-digit Ration Card number';
