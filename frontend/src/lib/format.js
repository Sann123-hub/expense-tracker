// Local calendar date as YYYY-MM-DD. Using toISOString() here would be wrong for
// anyone east of UTC: at 02:00 IST it still reports yesterday.
export const localDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const today = () => localDate();
export const currentMonth = () => localDate().slice(0, 7);

export const money = (n) =>
  '₹' +
  Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const shortMoney = (n) => {
  const v = Number(n || 0);
  if (Math.abs(v) >= 10000000) return '₹' + (v / 10000000).toFixed(1) + 'Cr';
  if (Math.abs(v) >= 100000) return '₹' + (v / 100000).toFixed(1) + 'L';
  if (Math.abs(v) >= 1000) return '₹' + (v / 1000).toFixed(1) + 'k';
  return '₹' + v;
};

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// '2026-04' -> 'Apr 26'
export const monthLabel = (month) => {
  const [y, m] = String(month).split('-').map(Number);
  return `${MONTH_NAMES[(m || 1) - 1]} ${String(y).slice(2)}`;
};

export const CATEGORY_COLORS = [
  '#6366f1', '#f43f5e', '#f59e0b', '#10b981', '#0ea5e9',
  '#a855f7', '#84cc16', '#ec4899', '#14b8a6', '#fb923c',
];

const csvCell = (v) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// Excel needs the BOM to read UTF-8 (₹) correctly.
export function downloadTransactionsCsv(items, filename = 'transactions.csv') {
  const header = ['Date', 'Type', 'Category', 'Description', 'Amount'];
  const rows = items.map((t) => [t.date.slice(0, 10), t.type, t.category, t.description || '', t.amount]);
  const csv = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
