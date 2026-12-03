export function formatCurrency(amount: number): string {
  return `Rs ${Number(amount || 0).toLocaleString('en-PK')}`;
}

export function getTodayStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDaysAgoStr(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatNiceDate(dateStr: string): string {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function calculateTrend(current: number, previous: number): {
  label: string;
  direction: 'up' | 'down' | 'neutral';
} {
  if (previous === 0 && current === 0) {
    return { label: '0% vs last wk', direction: 'neutral' };
  }
  if (previous === 0) {
    return { label: 'New vs last wk', direction: 'up' };
  }
  const pct = ((current - previous) / previous) * 100;
  if (pct > 0) {
    return { label: `+${Math.round(pct)}% vs last wk`, direction: 'up' };
  }
  if (pct < 0) {
    return { label: `-${Math.abs(Math.round(pct))}% vs last wk`, direction: 'down' };
  }
  return { label: '0% vs last wk', direction: 'neutral' };
}

export function getCnicDigits(value: string): string {
  return value.replace(/\D/g, '').slice(0, 13);
}

export function formatCnicInput(value: string): string {
  const digits = getCnicDigits(value);
  if (digits.length <= 5) return digits;
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

