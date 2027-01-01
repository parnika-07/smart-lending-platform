# VeriLend — AI-Powered Smart Lending Lender Dashboard

Institutional **Lender Frontend** for an AI-powered, blockchain-enabled smart lending and financial trust platform. Built for rapid local execution and clean integration with backend REST APIs, AI/ML credit risk + SHAP services, and Solidity smart contracts.

> **Scope Note**: This repository implements **only the Lender Dashboard frontend**. Mock services and clearly labeled demo/placeholder records are used until connected to your team's backend API, AI/ML model server, and deployed smart contract.

---

## Technology Stack

- **React 19** + **TypeScript**
- **Vite** (fast local dev & production bundler)
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **React Router DOM** (client-side routing)
- **Lucide React** (institutional iconography)
- **Recharts** (portfolio trends, status distribution, horizontal SHAP attribution charts)
- **Axios** (prepared REST API & AI service clients)
- **ethers.js v6** (prepared smart-contract & browser wallet integration layer)

---

## Installation & Running Locally

1. Navigate into the project directory:
   ```bash
   cd smart-lending-lender-dashboard
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Optional: copy `.env.example` to `.env` to configure custom API or blockchain values:
   ```bash
   cp .env.example .env
   ```
4. Start the local development server:
   ```bash
   npm run dev
   ```
5. Build for production & type-check:
   ```bash
   npm run build
   ```

---

## Folder Structure

```text
src/
  components/
    borrower/        # BorrowerProfileCard, LoanRequestSummaryCard
    common/          # Badges, MetricCard, ModalDialog, ToastContainer, FeedbackStates
    dashboard/       # PortfolioCharts, RecentApplicationsTable, RecentActivityFeed
    decisions/       # DecisionPanel (Approve/Reject confirmation + mandatory reason)
    loans/           # DisbursementSection, RepaymentSection
    risk/            # RiskAssessmentPanel, ShapExplanationChart
  config/
    apiConfig.ts     # Axios instances, env URLs, endpoint definitions
  context/
    LendingContext.tsx # Centralized reactive session state & derived KPI metrics
  data/
    mockData.ts      # Synthetic borrowers, applications, illustrative risk/SHAP data
  hooks/
    useLending.ts    # Hook to consume LendingContext
  integrations/
    blockchain/      # ethers.js provider, contract ABI/address placeholders, operations
  layouts/
    MainLayout.tsx   # Persistent sidebar, role indicator, notifications, global search
  pages/
    OverviewPage.tsx
    LoanApplicationsPage.tsx
    ApplicationDetailPage.tsx
    RiskAnalysisPage.tsx
    LoanManagementPage.tsx
    TransactionHistoryPage.tsx
    SettingsPage.tsx
  services/          # Modular service layer (easy to swap from mock to live HTTP)
    applicationService.ts
    borrowerService.ts
    riskService.ts
    decisionService.ts
    disbursementService.ts
    repaymentService.ts
    transactionService.ts
  types/
    lending.ts       # Core TypeScript interfaces
  utils/
    formatters.ts    # Currency, date, hash truncation helpers
```

---

## Mock Data & Synthetic Records

All initial records live in `src/data/mockData.ts`:
- `DEFAULT_LENDER_PROFILE`
- `INITIAL_BORROWERS` (strictly synthetic names, emails, phones, and `ipfs://`/`vault://` document storage references—no real personal identity numbers)
- `INITIAL_APPLICATIONS`
- `INITIAL_RISK_ASSESSMENTS` (illustrative AI predictions and SHAP feature values)
- `INITIAL_LOAN_ACCOUNTS` (disbursed loan balances, schedules, repayment histories)
- `INITIAL_TRANSACTIONS` (includes both `SUCCESS` and `FAILED` demo ledger entries)

All Overview summary cards and charts derive directly from `LendingContext` state rather than hardcoded numbers.

---

## Backend API Integration Instructions

1. Open `.env` (copied from `.env.example`) and set:
   ```env
   VITE_API_BASE_URL=http://localhost:8000/api/v1
   VITE_USE_MOCK_DATA=false
   ```
2. Update endpoint paths if needed in `src/config/apiConfig.ts`.
3. Inspect `src/services/*.ts` (`applicationService`, `borrowerService`, `decisionService`, `disbursementService`, `repaymentService`, `transactionService`). Each service already branches on `API_CONFIG.useMockData` and uses `apiClient` (Axios) when mock mode is disabled.

---

## AI/ML Risk & SHAP Integration Instructions

- The frontend **never computes** risk scores or SHAP values locally.
- Set `VITE_AI_SERVICE_URL` in `.env` (e.g., `http://localhost:8001/ai/v1`).
- Ensure your backend returns responses matching `RiskAssessment` and `SHAPExplanation` in `src/types/lending.ts` from `riskService.getRiskAssessment()` and `riskService.getShapExplanation()` (`src/services/riskService.ts`).
- Set `isIllustrativeDemoData: false` in your live API payload so the illustrative sample banner is automatically hidden.

---

## Smart Contract Integration Instructions (`ethers.js`)

1. Set your deployed contract address and network RPC details in `.env`:
   ```env
   VITE_CHAIN_ID=11155111
   VITE_CHAIN_NAME=Sepolia Testnet
   VITE_RPC_URL=https://sepolia.infura.io/v3/YOUR_KEY
   VITE_LENDING_CONTRACT_ADDRESS=0xYourDeployedContractAddress
   ```
2. Paste your compiled contract ABI JSON array into `LENDING_CONTRACT_ABI` inside `src/integrations/blockchain/abi.ts`.
3. Map the actual Solidity method names and event listeners inside `src/integrations/blockchain/lendingContract.ts` (`submitDecisionOnChain`, `disburseLoanOnChain`, `recordRepaymentOnChain`, `subscribeToLendingContractEvents`).
