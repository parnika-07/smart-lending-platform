import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';

export const API_CONFIG = {
  baseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api',
  aiServiceUrl: import.meta.env.VITE_AI_SERVICE_URL || 'http://localhost:8000',
  useMockData: import.meta.env.VITE_USE_MOCK_DATA !== 'false',
  timeoutMs: 12000,
} as const;

export const API_ENDPOINTS = {
  auth: {
    login: '/auth/login',
    register: '/auth/register',
    otpSend: '/auth/otp/send',
    otpVerify: '/auth/otp/verify',
    lenderBanks: '/auth/lender-banks',
    refresh: '/auth/refresh',
    logout: '/auth/logout',
    me: '/auth/me',
  },
  applications: {
    list: '/loans',
    detail: (id: string) => `/loans/${id}`,
    borrower: (id: string) => `/loans/${id}/borrower`,
  },
  risk: {
    trigger: (applicationId: string) => `/loans/${applicationId}/risk-assessment`,
    assessment: (applicationId: string) => `/loans/${applicationId}/risk-assessment`,
  },
  decisions: {
    submit: (applicationId: string) => `/loans/${applicationId}/decision`,
    get: (applicationId: string) => `/loans/${applicationId}/decision`,
  },
  disbursements: {
    initiate: (applicationId: string) => `/loans/${applicationId}/disburse`,
  },
  repayments: {
    listByLoan: (applicationId: string) => `/loans/${applicationId}/repayments`,
    summary: (applicationId: string) => `/loans/${applicationId}/repayment-summary`,
    record: (applicationId: string) => `/loans/${applicationId}/repayments`,
  },
  transactions: {
    list: '/transactions',
  },
  documents: {
    metadata: (docId: number | string) => `/documents/${docId}/metadata`,
    download: (docId: number | string) => `/documents/${docId}`,
  },
  audit: {
    events: '/audit/events',
    verify: '/audit/verify',
  },
  integrations: {
    status: '/integrations/status',
  },
} as const;

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  errorCode?: string;
  timestamp: string;
}

const ACCESS_TOKEN_KEY = 'verilend_access_token';
const REFRESH_TOKEN_KEY = 'verilend_refresh_token';

export const tokenStorage = {
  getAccessToken: () => localStorage.getItem(ACCESS_TOKEN_KEY),
  getRefreshToken: () => localStorage.getItem(REFRESH_TOKEN_KEY),
  setTokens: (accessToken: string, refreshToken: string) => {
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  },
  clear: () => {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  },
};

export const apiClient = axios.create({
  baseURL: API_CONFIG.baseUrl,
  timeout: API_CONFIG.timeoutMs,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = tokenStorage.getAccessToken();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

async function attemptTokenRefresh(): Promise<string | null> {
  const refreshToken = tokenStorage.getRefreshToken();
  if (!refreshToken) return null;

  try {
    const res = await axios.post<ApiEnvelope<{ accessToken: string; refreshToken: string }>>(
      `${API_CONFIG.baseUrl}${API_ENDPOINTS.auth.refresh}`,
      { refreshToken },
      { timeout: API_CONFIG.timeoutMs }
    );
    const { accessToken, refreshToken: nextRefresh } = res.data.data;
    tokenStorage.setTokens(accessToken, nextRefresh);
    return accessToken;
  } catch {
    tokenStorage.clear();
    return null;
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiEnvelope<unknown>>) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const status = error.response?.status;

    if (status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;
      if (!refreshPromise) {
        refreshPromise = attemptTokenRefresh().finally(() => {
          refreshPromise = null;
        });
      }
      const nextToken = await refreshPromise;
      if (nextToken) {
        originalRequest.headers.Authorization = `Bearer ${nextToken}`;
        return apiClient(originalRequest);
      }
    }

    const backendMessage = error.response?.data?.message;
    if (backendMessage) {
      return Promise.reject(new Error(backendMessage));
    }
    return Promise.reject(error);
  }
);

export const aiApiClient = axios.create({
  baseURL: API_CONFIG.aiServiceUrl,
  timeout: API_CONFIG.timeoutMs,
  headers: {
    'Content-Type': 'application/json',
  },
});
