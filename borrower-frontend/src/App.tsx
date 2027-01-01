import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { BorrowerLayout } from './components/BorrowerLayout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AiAssessmentPage } from './pages/AiAssessmentPage';
import { ApplyLoanPage } from './pages/ApplyLoanPage';
import { DashboardPage } from './pages/DashboardPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { LoanStatusPage } from './pages/LoanStatusPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { RepaymentPage } from './pages/RepaymentPage';

function ProtectedBorrowerShell({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-xs text-slate-500">
        Verifying borrower session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <BorrowerLayout>{children}</BorrowerLayout>;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedBorrowerShell>
                <DashboardPage />
              </ProtectedBorrowerShell>
            }
          />
          <Route
            path="/apply"
            element={
              <ProtectedBorrowerShell>
                <ApplyLoanPage />
              </ProtectedBorrowerShell>
            }
          />
          <Route
            path="/ai-assessment"
            element={
              <ProtectedBorrowerShell>
                <AiAssessmentPage />
              </ProtectedBorrowerShell>
            }
          />
          <Route
            path="/loans"
            element={
              <ProtectedBorrowerShell>
                <LoanStatusPage />
              </ProtectedBorrowerShell>
            }
          />
          <Route
            path="/loans/:id"
            element={
              <ProtectedBorrowerShell>
                <LoanStatusPage />
              </ProtectedBorrowerShell>
            }
          />
          <Route
            path="/repayments"
            element={
              <ProtectedBorrowerShell>
                <RepaymentPage />
              </ProtectedBorrowerShell>
            }
          />
          <Route
            path="/documents"
            element={
              <ProtectedBorrowerShell>
                <DocumentsPage />
              </ProtectedBorrowerShell>
            }
          />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
