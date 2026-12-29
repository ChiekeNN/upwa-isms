# The audit demo, and the format to use in January

Four files. The column names below are the template — fill them with real
figures in January and the same report comes out.

> Everything in this folder is invented: names, amounts, account numbers,
> receipts. No real pupil, parent or staff member appears here.

## 1. `bank-week.csv`

One week of the school account, exported from UBA or Zenith internet banking.

| Column | Meaning |
|---|---|
| `date` | `YYYY-MM-DD` |
| `reference` | the bank's own reference |
| `description` | the narration, exactly as the bank prints it |
| `amount` | **positive for money in, negative for money out**, no commas |

Export the date range you want audited. Do not tidy the narration — it is how a
transfer to a person gets recognised.

## 2. `accountant-weekly.csv`

The bursar's weekly report, one line per receipt or payment.

| Column | Meaning |
|---|---|
| `date` | `YYYY-MM-DD` |
| `description` | what it was, including the pupil name or receipt number |
| `amount` | positive, no commas |
| `direction` | `IN` for money received, `OUT` for money spent |

## 3. `payroll.csv`

| Column | Meaning |
|---|---|
| `staff_number` | the staff number; blank if the file has none |
| `name` | as written on the payroll |
| `gross` | gross pay |
| `deductions` | total deductions |
| `net` | what was actually paid |
| `account` | the account the salary was paid into |

## 4. `staff-list.csv`

The people who actually work there.

| Column | Meaning |
|---|---|
| `staff_number` | staff number |
| `name` | full name |
| `status` | `ACTIVE`, `ENDED`, `ON_LEAVE` |
| `ended_on` | date they left, if they have |

## Running it

```
npm run demo:audit   # writes FINDINGS-REPORT.md
npm run test:audit   # proves the checks behave
```

The engine lives in `src/lib/audit/engine.ts`. It reads no database and calls no
network, so the same code that produced this demo runs on the real files.
