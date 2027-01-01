import {
  API_CONFIG,
  API_ENDPOINTS,
  apiClient,
  type ApiEnvelope,
} from '../config/apiConfig';
import { INITIAL_RISK_ASSESSMENTS } from '../data/mockData';
import type { RiskAssessment, SHAPExplanation } from '../types';

const delay = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms));

interface BackendRiskDto {
  id: number;
  applicationReference: string;
  modelVersion: string;
  riskScore: number;
  riskCategory: 'LOW' | 'MEDIUM' | 'HIGH';
  predictionSummary: string;
  shapExplanation: Array<{
    feature_name: string;
    feature_value: unknown;
    shap_value: number;
    impact: string;
  }>;
  createdAt: string;
}

function mapRiskAssessment(dto: BackendRiskDto): RiskAssessment {
  const pd = Number(dto.riskScore);
  const creditScore = Math.max(0, Math.min(1000, Math.round((1 - pd) * 1000)));
  const shapFeatures = dto.shapExplanation.map((f) => ({
    featureName: f.feature_name,
    featureLabel: f.feature_name.replace(/_/g, ' '),
    featureValue: String(f.feature_value ?? ''),
    shapValue: Number(f.shap_value),
    impactDirection:
      f.impact === 'INCREASES_RISK'
        ? ('INCREASES_RISK' as const)
        : ('DECREASES_RISK' as const),
  }));

  return {
    applicationId: dto.applicationReference,
    riskCategory: dto.riskCategory,
    creditRiskScore: creditScore,
    probabilityOfDefault: pd,
    modelVersion: dto.modelVersion,
    evaluatedAt: dto.createdAt,
    isIllustrativeDemoData: false,
    dataSourceLabel: `Live Python ML Service (${dto.modelVersion})`,
    predictionSummary: dto.predictionSummary,
    keyInfluencingFactors: shapFeatures
      .slice(0, 3)
      .map((f) => `${f.featureLabel}: ${f.featureValue} (${f.impactDirection.replace('_', ' ')})`),
    shapExplanation: {
      applicationId: dto.applicationReference,
      baseValue: 0.165,
      outputValue: pd,
      modelVersion: dto.modelVersion,
      isIllustrativeDemoData: false,
      dataSourceLabel: `Live Python ML Service (${dto.modelVersion})`,
      explanationSummary: dto.predictionSummary,
      features: shapFeatures,
    },
  };
}

/**
 * Risk Service
 *
 * IMPORTANT: The frontend NEVER computes credit risk predictions or SHAP values.
 * This service retrieves pre-computed AI predictions and SHAP feature contributions
 * from the Spring Boot -> Python ML backend (or illustrative sample responses in mock mode).
 */
export const riskService = {
  async triggerRiskAssessment(applicationId: string): Promise<RiskAssessment> {
    if (API_CONFIG.useMockData) {
      const existing = INITIAL_RISK_ASSESSMENTS[applicationId];
      if (!existing) throw new Error(`No sample risk data for ${applicationId}`);
      return structuredClone(existing);
    }
    const { data } = await apiClient.post<ApiEnvelope<BackendRiskDto>>(
      API_ENDPOINTS.risk.trigger(applicationId)
    );
    return mapRiskAssessment(data.data);
  },

  async getRiskAssessment(applicationId: string): Promise<RiskAssessment | null> {
    if (!API_CONFIG.useMockData) {
      try {
        const { data } = await apiClient.get<ApiEnvelope<BackendRiskDto>>(
          API_ENDPOINTS.risk.assessment(applicationId)
        );
        return mapRiskAssessment(data.data);
      } catch {
        return null;
      }
    }
    await delay();
    const assessment = INITIAL_RISK_ASSESSMENTS[applicationId];
    return assessment ? structuredClone(assessment) : null;
  },

  async getShapExplanation(applicationId: string): Promise<SHAPExplanation | null> {
    const assessment = await this.getRiskAssessment(applicationId);
    return assessment ? assessment.shapExplanation : null;
  },

  async getAllRiskAssessments(): Promise<Record<string, RiskAssessment>> {
    if (!API_CONFIG.useMockData) {
      const { data } = await apiClient.get<
        ApiEnvelope<{ items: Array<{ applicationReference: string }> }>
      >(API_ENDPOINTS.applications.list, { params: { page: 0, size: 100 } });

      const entries = await Promise.all(
        data.data.items.map(async (loan) => {
          const r = await this.getRiskAssessment(loan.applicationReference);
          return r ? ([loan.applicationReference, r] as const) : null;
        })
      );
      return Object.fromEntries(
        entries.filter((e): e is readonly [string, RiskAssessment] => e !== null)
      );
    }
    await delay(80);
    return structuredClone(INITIAL_RISK_ASSESSMENTS);
  },
};
