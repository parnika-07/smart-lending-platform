import {
  API_CONFIG,
  API_ENDPOINTS,
  apiClient,
  tokenStorage,
  type ApiEnvelope,
} from '../config/apiConfig';
import { DEFAULT_LENDER_PROFILE } from '../data/mockData';
import type { LenderProfile } from '../types';

export interface BackendUserProfile {
  id: number;
  fullName: string;
  email: string;
  role: 'LENDER' | 'BORROWER' | 'ADMIN' | 'AUDITOR';
  accountStatus: string;
  institutionName?: string;
  title?: string;
}

export interface AuthSessionPayload {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInMs: number;
  user: BackendUserProfile;
}

export interface AuditVerificationResult {
  valid: boolean;
  totalEventsChecked: number;
  firstInvalidEventId: number | null;
  failureReason: string | null;
  verifiedAt: string;
  notice: string;
}

export interface OtpSentResponse {
  email: string;
  expiresAt: string;
  deliveryMode: string;
  message: string;
}

export interface VerifyOtpResponse {
  email: string;
  verified: boolean;
  message: string;
}

export const authService = {
  async sendLenderOtp(email: string, bankCode: string): Promise<OtpSentResponse> {
    const { data } = await apiClient.post<ApiEnvelope<OtpSentResponse>>(
      API_ENDPOINTS.auth.otpSend,
      { email, role: 'LENDER', bankCode }
    );
    return data.data;
  },

  async verifyOtp(email: string, otpCode: string): Promise<VerifyOtpResponse> {
    const { data } = await apiClient.post<ApiEnvelope<VerifyOtpResponse>>(
      API_ENDPOINTS.auth.otpVerify,
      { email, otpCode }
    );
    return data.data;
  },

  async registerLender(payload: {
    fullName: string;
    email: string;
    password: string;
    bankCode: string;
    institutionName?: string;
    otpCode: string;
  }): Promise<LenderProfile> {
    const { data } = await apiClient.post<ApiEnvelope<AuthSessionPayload>>(
      API_ENDPOINTS.auth.register,
      {
        fullName: payload.fullName,
        email: payload.email,
        password: payload.password,
        role: 'LENDER',
        bankCode: payload.bankCode,
        institutionName: payload.institutionName,
        otpCode: payload.otpCode,
      }
    );
    const session = data.data;
    tokenStorage.setTokens(session.accessToken, session.refreshToken);
    return {
      id: `LND-${session.user.id}`,
      name: session.user.fullName,
      role: 'LENDER',
      title: session.user.title || 'Credit Underwriter',
      institutionName: session.user.institutionName || 'Verified Bank Desk',
      email: session.user.email,
      walletAddressPlaceholder: 'Configured on Backend Web3j Adapter',
    };
  },

  async login(email: string, password: string): Promise<LenderProfile> {
    if (API_CONFIG.useMockData) {
      return DEFAULT_LENDER_PROFILE;
    }

    const { data } = await apiClient.post<ApiEnvelope<AuthSessionPayload>>(
      API_ENDPOINTS.auth.login,
      { email, password }
    );
    const session = data.data;
    tokenStorage.setTokens(session.accessToken, session.refreshToken);

    return {
      id: `LND-${session.user.id}`,
      name: session.user.fullName,
      role: 'LENDER',
      title: session.user.title || 'Senior Credit Underwriter',
      institutionName: session.user.institutionName || 'VeriLend Institutional Desk',
      email: session.user.email,
      walletAddressPlaceholder: 'Configured on Backend Web3j Adapter',
    };
  },

  async logout(): Promise<void> {
    if (!API_CONFIG.useMockData) {
      const refreshToken = tokenStorage.getRefreshToken();
      try {
        await apiClient.post(API_ENDPOINTS.auth.logout, { refreshToken });
      } catch {
        // Ignore network errors on logout
      }
    }
    tokenStorage.clear();
  },

  async verifyAuditLedger(): Promise<AuditVerificationResult> {
    if (API_CONFIG.useMockData) {
      return {
        valid: true,
        totalEventsChecked: 0,
        firstInvalidEventId: null,
        failureReason: null,
        verifiedAt: new Date().toISOString(),
        notice: 'Mock mode active — switch VITE_USE_MOCK_DATA=false to verify PostgreSQL SHA-256 audit hash chain.',
      };
    }

    const { data } = await apiClient.get<ApiEnvelope<AuditVerificationResult>>(
      API_ENDPOINTS.audit.verify
    );
    return data.data;
  },

  async getIntegrationStatus(): Promise<Record<string, unknown>> {
    if (API_CONFIG.useMockData) {
      return { mode: 'MOCK_SANDBOX' };
    }
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      API_ENDPOINTS.integrations.status
    );
    return data.data;
  },
};
