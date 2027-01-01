import { apiClient, tokenStore, type ApiEnvelope } from './apiClient';
import type {
  AuthResponse,
  EmploymentType,
  IdentityVerificationDto,
  UserProfile,
  UserRole,
} from '../types/borrower';

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  employmentType?: EmploymentType;
  employerName?: string;
  jobTitle?: string;
  monthlyIncome?: number;
  employmentLength?: number;
  existingDebt?: number;
  syntheticPhone?: string;
  location?: string;
  institutionName?: string;
  lenderTitle?: string;
  bankCode?: string;
  otpCode?: string;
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
  async sendOtp(email: string, role: UserRole, bankCode?: string): Promise<OtpSentResponse> {
    const { data } = await apiClient.post<ApiEnvelope<OtpSentResponse>>('/auth/otp/send', {
      email,
      role,
      bankCode,
    });
    return data.data;
  },

  async verifyOtp(email: string, otpCode: string): Promise<VerifyOtpResponse> {
    const { data } = await apiClient.post<ApiEnvelope<VerifyOtpResponse>>('/auth/otp/verify', {
      email,
      otpCode,
    });
    return data.data;
  },

  async register(payload: RegisterPayload): Promise<AuthResponse> {
    const { data } = await apiClient.post<ApiEnvelope<AuthResponse>>('/auth/register', payload);
    tokenStore.setTokens(data.data.accessToken, data.data.refreshToken);
    return data.data;
  },

  async login(email: string, password: string): Promise<AuthResponse> {
    const { data } = await apiClient.post<ApiEnvelope<AuthResponse>>('/auth/login', {
      email,
      password,
    });
    tokenStore.setTokens(data.data.accessToken, data.data.refreshToken);
    return data.data;
  },

  async logout(): Promise<void> {
    const refreshToken = tokenStore.getRefreshToken();
    try {
      await apiClient.post('/auth/logout', { refreshToken });
    } catch {
      // Ignore network error on logout
    }
    tokenStore.clear();
  },

  async getMe(): Promise<UserProfile> {
    const { data } = await apiClient.get<ApiEnvelope<UserProfile>>('/auth/me');
    return data.data;
  },

  async verifyDemoIdentity(
    verificationMethod: string,
    credentialReference: string
  ): Promise<IdentityVerificationDto> {
    const { data } = await apiClient.post<ApiEnvelope<IdentityVerificationDto>>(
      '/auth/identity/verify',
      { verificationMethod, credentialReference }
    );
    return data.data;
  },
};
