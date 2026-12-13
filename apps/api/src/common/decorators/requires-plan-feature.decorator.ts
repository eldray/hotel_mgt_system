import { SetMetadata } from '@nestjs/common';

export const PLAN_FEATURE_KEY = 'requiredPlanFeature';

/** Usage: @RequiresPlanFeature('pos') — gates a whole controller/route behind a plan tier. */
export const RequiresPlanFeature = (featureKey: string) => SetMetadata(PLAN_FEATURE_KEY, featureKey);
