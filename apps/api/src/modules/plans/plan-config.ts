// Static config rather than a DB table (section 54's "allow features to
// be enabled/disabled by subscription plan" could be a DB-editable
// FeatureFlag model for a real deployment) — deliberately kept as code
// for this pass since it's simpler to reason about and test, and is
// still the single source of truth every limit/gate check reads from.
// Moving this to a DB-backed model later would only mean swapping what
// PlanLimitsService.getConfig() reads from, not touching any caller.

export interface PlanConfig {
  maxRooms: number; // per tenant, across all its properties
  maxUsers: number; // per tenant
  features: string[]; // feature keys enabled for this plan; '*' = all
}

export const PLAN_CONFIG: Record<string, PlanConfig> = {
  STARTER: {
    maxRooms: 15,
    maxUsers: 5,
    features: ['front-desk', 'housekeeping', 'maintenance'],
  },
  PROFESSIONAL: {
    maxRooms: 60,
    maxUsers: 20,
    features: [
      'front-desk', 'housekeeping', 'maintenance',
      'pos', 'inventory', 'purchasing', 'reports-advanced', 'night-audit',
    ],
  },
  ENTERPRISE: {
    maxRooms: Infinity,
    maxUsers: Infinity,
    features: ['*'],
  },
};

export function planHasFeature(plan: string, featureKey: string): boolean {
  const config = PLAN_CONFIG[plan];
  if (!config) return false;
  return config.features.includes('*') || config.features.includes(featureKey);
}
