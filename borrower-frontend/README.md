# VeriLend — Borrower Portal Frontend

React + TypeScript + Vite + Tailwind CSS Borrower frontend connected directly to the Spring Boot backend API (`http://localhost:8080/api`).

## Pages Implemented

| Page | Route | Elements |
|---|---|---|
| Register | `/register` | Full name, email, password, role, income/employment fields (`POST /api/auth/register`) |
| Login | `/login` | Email, password, seeded dev credential helper (`POST /api/auth/login`) |
| Dashboard | `/dashboard` | Total loan amount, latest status, latest risk category, demo identity verification, applications list |
| Apply Loan | `/apply` | Income, loan amount, tenure, repayment history, purpose, optional synthetic IPFS document upload |
| AI Assessment | `/ai-assessment` | Risk category, score, summary, Recharts horizontal SHAP chart; handles ML-pending/unavailable gracefully |
| Loan Details | `/loans` & `/loans/:id` | Application ID, lifecycle status, decision, reason, lender info, blockchain status |
| Repayment | `/repayments` | Original amount, repaid, outstanding balance, progress bar, repayment history |
| Documents | `/documents` | Loan agreement preview & `.txt` download, IPFS document upload, CID list, IPFS file download |

## Running Locally

```bash
cd C:\Users\HP\.gemini\antigravity\scratch\smart-lending-platform\borrower-frontend
npm install
npm run dev
```

Runs on `http://127.0.0.1:5174` (alongside the Lender Dashboard on `5173` and Spring Boot backend on `8080`).
