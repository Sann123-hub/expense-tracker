import { CATEGORY_COLORS, money, monthLabel, shortMoney } from './lib/format';

// Expense breakdown as a donut. No chart library: one SVG, one circle per slice.
export function Donut({ data }) {
  const items = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const total = items.reduce((s, [, v]) => s + v, 0);
  const size = 200;
  const stroke = 26;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;

  if (!total) {
    return <p className="muted center empty">No expenses in this period yet.</p>;
  }

  let offset = 0;
  return (
    <div className="donut-wrap">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Expenses by category">
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
          {items.map(([label, value], i) => {
            const len = (value / total) * circumference;
            const el = (
              <circle
                key={label}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={CATEGORY_COLORS[i % CATEGORY_COLORS.length]}
                strokeWidth={stroke}
                strokeDasharray={`${len} ${circumference - len}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
              >
                <title>{`${label}: ${money(value)}`}</title>
              </circle>
            );
            offset += len;
            return el;
          })}
        </g>
        <text x="50%" y="47%" textAnchor="middle" className="donut-total">{shortMoney(total)}</text>
        <text x="50%" y="60%" textAnchor="middle" className="donut-caption">spent</text>
      </svg>
      <ul className="legend">
        {items.map(([label, value], i) => (
          <li key={label}>
            <span className="dot" style={{ background: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }} />
            <span className="legend-label">{label}</span>
            <span className="legend-value">
              {money(value)}
              <em>{Math.round((value / total) * 100)}%</em>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Income vs expense per month for the last N months.
export function TrendBars({ data }) {
  if (!data?.length) return null;
  const max = Math.max(...data.map((d) => Math.max(d.income, d.expense)), 1);

  return (
    <div className="trend">
      <div className="trend-legend">
        <span><i className="dot income" /> Income</span>
        <span><i className="dot expense" /> Expense</span>
      </div>
      <div className="trend-plot">
        {data.map((d) => (
          <div className="trend-col" key={d.month} title={`${monthLabel(d.month)} — in ${money(d.income)}, out ${money(d.expense)}`}>
            <div className="trend-bars">
              <div className="bar income" style={{ height: `${Math.max((d.income / max) * 100, d.income ? 2 : 0)}%` }} />
              <div className="bar expense" style={{ height: `${Math.max((d.expense / max) * 100, d.expense ? 2 : 0)}%` }} />
            </div>
            <span className="trend-x">{monthLabel(d.month)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
