import { z } from "zod";

export const postMarkUsefulSchema = z.object({
  aggregationId: z.coerce.number().int().positive().nonoptional(),
  evidenceId: z.coerce.number().positive().nonoptional(),
});
