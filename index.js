import { quotaMeterCostProjection } from './cost.js'

/** Host half of the quota meter bundle: one session projection of estimated consumed balance. */
export const inject = ['sessionProjections']

export async function apply(ctx) {
  await ctx.sessionProjections.register(quotaMeterCostProjection)
}
