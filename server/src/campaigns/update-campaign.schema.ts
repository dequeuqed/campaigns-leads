import { z } from 'zod';
import { campaignFields } from './create-campaign.schema.js';

export const campaignIdParamsSchema = z.object({ id: z.uuid() });

export type CampaignIdParams = z.infer<typeof campaignIdParamsSchema>;

export const updateCampaignSchema = campaignFields
  .partial()
  .extend({ version: z.int().positive() })
  .refine((patch) => Object.keys(patch).some((key) => key !== 'version'), {
    message: 'At least one field to update is required',
    when: (payload) => !payload.issues.length,
  });

export type UpdateCampaignInput = z.infer<typeof updateCampaignSchema>;
