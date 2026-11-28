/** Statement imports use a deliberately strict, bank-neutral CSV contract. */
export type StatementLine = { date: string; reference: string; description: string; amount: number };
export function parseStatement(csv: string): StatementLine[] {
  const rows: string[][] = []; let row: string[] = [], value = '', quoted = false;
  csv = csv.replace(/^\uFEFF/, '');
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];
    if (c === '"') { if (quoted && csv[i + 1] === '"') { value += '"'; i++; } else quoted = !quoted; }
    else if (c === ',' && !quoted) { row.push(value); value = ''; }
    else if (c === '\n' && !quoted) { row.push(value.replace(/\r$/, '')); if (row.some(v => v.trim())) rows.push(row); row = []; value = ''; }
    else value += c;
  }
  if (quoted) throw new Error('Unclosed CSV quotation.');
  row.push(value.replace(/\r$/, '')); if (row.some(v => v.trim())) rows.push(row);
  const header = rows.shift()?.map(v => v.trim().toLowerCase());
  if (header?.join(',') !== 'date,reference,description,amount') throw new Error('CSV columns must be date,reference,description,amount. Credits are positive; debits negative.');
  if (!rows.length || rows.length > 5000) throw new Error('Import 1–5,000 statement lines per file.');
  const seen = new Set<string>();
  return rows.map((r, i) => {
    const [date, reference, description, raw] = r.map(v => v.trim());
    if (r.length !== 4 || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10) !== date) throw new Error(`Invalid date or columns on row ${i + 2}.`);
    if (!reference || reference.length > 160 || !description || description.length > 1000 || !/^-?\d{1,11}(\.\d{1,2})?$/.test(raw) || Number(raw) === 0) throw new Error(`Invalid reference, description or amount on row ${i + 2}.`);
    if (seen.has(reference.toUpperCase())) throw new Error(`Duplicate reference on row ${i + 2}; review with the bank before importing.`);
    seen.add(reference.toUpperCase());
    return { date, reference, description, amount: Number(raw) };
  });
}
export type LedgerPayment = { id: string; external_reference: string; settlement_reference: string | null; amount: number; status: string; created_at: string; verified_by?: string | null };
export function suggestMatches(line: StatementLine, payments: LedgerPayment[]) {
  if (line.amount <= 0) return [];
  const ref = line.reference.trim().toUpperCase();
  return payments.filter(p => p.status !== 'REVERSED' && p.status !== 'REJECTED' && Math.round(Number(p.amount)*100) === Math.round(line.amount*100)).map(p => ({
    ...p, exactReference: [p.external_reference, p.settlement_reference].some(r => r?.trim().toUpperCase() === ref),
    dateDistance: Math.abs(Date.parse(p.created_at.slice(0,10)) - Date.parse(line.date)) / 86400000,
  })).filter(p => p.exactReference || p.dateDistance <= 3).sort((a,b) => Number(b.exactReference)-Number(a.exactReference) || a.dateDistance-b.dateDistance);
}
