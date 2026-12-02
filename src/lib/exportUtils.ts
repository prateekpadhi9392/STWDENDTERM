import {
  EXPENSE_CATEGORIES,
  Expense,
  formatDisplayDate,
  formatINR,
} from '../types/expense';

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function downloadMonthlyCSV(monthISO: string, expenses: Expense[]) {
  const header = ['Date', 'Category', 'Amount (INR)', 'Formatted Amount'];
  const rows = [...expenses]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((e) => [e.date, e.category, e.amount.toFixed(2), formatINR(e.amount)]);

  const total = expenses.reduce((sum, e) => sum + e.amount, 0);
  rows.push(['TOTAL', 'All Categories', total.toFixed(2), formatINR(total)]);

  const csvContent =
    '\uFEFF' +
    [header, ...rows]
      .map((cols) =>
        cols
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(','),
      )
      .join('\n');

  triggerDownload(
    `bennett-campus-expenses-${monthISO}.csv`,
    csvContent,
    'text/csv;charset=utf-8;',
  );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function downloadMonthlyReport(params: {
  monthISO: string;
  monthLabel: string;
  expenses: Expense[];
  monthlyBudget: number | null;
  studentName: string;
  studentEmail: string;
}) {
  const { monthISO, monthLabel, expenses, monthlyBudget, studentName, studentEmail } = params;
  const totalSpent = expenses.reduce((sum, e) => sum + e.amount, 0);

  const categoryRows = EXPENSE_CATEGORIES.map((cat) => {
    const catItems = expenses.filter((e) => e.category === cat);
    const catTotal = catItems.reduce((sum, e) => sum + e.amount, 0);
    const pct = totalSpent > 0 ? ((catTotal / totalSpent) * 100).toFixed(1) : '0.0';
    return `
      <tr>
        <td>${escapeHtml(cat)}</td>
        <td class="num">${catItems.length}</td>
        <td class="num">${pct}%</td>
        <td class="num">${escapeHtml(formatINR(catTotal))}</td>
      </tr>
    `;
  }).join('');

  const txRows = [...expenses]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(
      (e) => `
      <tr>
        <td>${escapeHtml(formatDisplayDate(e.date))}</td>
        <td>${escapeHtml(e.category)}</td>
        <td class="num">${escapeHtml(formatINR(e.amount))}</td>
      </tr>
    `,
    )
    .join('');

  const budgetSection =
    monthlyBudget && monthlyBudget > 0
      ? `<div class="stat"><span>Monthly Budget</span><strong>${escapeHtml(formatINR(monthlyBudget))}</strong></div>
         <div class="stat"><span>Remaining</span><strong>${escapeHtml(formatINR(monthlyBudget - totalSpent))}</strong></div>`
      : '';

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>BENNETT CAMPUS | Student Finance Statement — ${escapeHtml(monthLabel)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #1A1918; background: #FAF7F2; margin: 0; padding: 32px; }
    .sheet { max-width: 780px; margin: 0 auto; background: #fff; border: 1px solid #E7E1D6; border-radius: 16px; padding: 36px; }
    .brand { font-size: 12px; letter-spacing: 0.08em; color: #6E1423; font-weight: 700; margin-bottom: 6px; }
    h1 { font-size: 24px; margin: 0 0 6px; color: #1A1918; }
    .meta { color: #57534E; font-size: 13px; margin-bottom: 24px; }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-bottom: 28px; }
    .stat { border: 1px solid #E7E1D6; border-radius: 12px; padding: 14px; background: #FAF7F2; }
    .stat span { display: block; font-size: 12px; color: #57534E; margin-bottom: 4px; }
    .stat strong { font-size: 18px; font-variant-numeric: tabular-nums; color: #1A1918; }
    h2 { font-size: 15px; margin: 24px 0 10px; color: #6E1423; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 10px 8px; border-bottom: 1px solid #E7E1D6; }
    th { color: #57534E; font-weight: 600; background: #FAF7F2; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .footer { margin-top: 28px; font-size: 12px; color: #78716C; text-align: center; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="brand">BENNETT CAMPUS · STUDENT FINANCE</div>
    <h1>Monthly Hostel Expense Statement</h1>
    <div class="meta">${escapeHtml(monthLabel)} · ${escapeHtml(studentName)} (${escapeHtml(studentEmail)})</div>
    <div class="stats">
      <div class="stat"><span>Total Spent</span><strong>${escapeHtml(formatINR(totalSpent))}</strong></div>
      <div class="stat"><span>Transactions</span><strong>${expenses.length}</strong></div>
      ${budgetSection}
    </div>
    <h2>Category Summary</h2>
    <table>
      <thead><tr><th>Category</th><th class="num">Entries</th><th class="num">Share</th><th class="num">Total</th></tr></thead>
      <tbody>${categoryRows}</tbody>
    </table>
    <h2>Expense Transactions</h2>
    <table>
      <thead><tr><th>Date</th><th>Category</th><th class="num">Amount</th></tr></thead>
      <tbody>${txRows || '<tr><td colspan="3">No expenses recorded for this month.</td></tr>'}</tbody>
    </table>
    <div class="footer">Generated on ${escapeHtml(new Date().toLocaleDateString('en-IN', { dateStyle: 'long' }))} · BENNETT CAMPUS — Greater Noida</div>
  </div>
</body>
</html>`;

  triggerDownload(
    `bennett-campus-statement-${monthISO}.html`,
    html,
    'text/html;charset=utf-8;',
  );
}
