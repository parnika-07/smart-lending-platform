import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LendingProvider } from './context/LendingContext';
import { MainLayout } from './layouts';
import {
  ApplicationDetailPage,
  LoanApplicationsPage,
  LoanManagementPage,
  OverviewPage,
  RiskAnalysisPage,
  SettingsPage,
  TransactionHistoryPage,
} from './pages';

export default function App() {
  return (
    <BrowserRouter>
      <LendingProvider>
        <MainLayout>
          <Routes>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/applications" element={<LoanApplicationsPage />} />
            <Route path="/applications/:id" element={<ApplicationDetailPage />} />
            <Route path="/risk-analysis" element={<RiskAnalysisPage />} />
            <Route path="/loans" element={<LoanManagementPage />} />
            <Route path="/transactions" element={<TransactionHistoryPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </MainLayout>
      </LendingProvider>
    </BrowserRouter>
  );
}
