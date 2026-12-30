import { BUSINESS_ANALYSIS_SKILL } from './src/method.js';
import { createBusinessAnalysisRegistry } from './src/registry.js';
import { registerRoutes } from './src/routes.js';
import { createTools } from './src/tools.js';

export const name = 'business-analysis-kit';
export const inject = ['tools', 'skills'];

/**
 * Host plugin entry.
 *
 * Registers:
 * - the `businessAnalysis` service: a data-source connector seam for later plugins;
 * - model-facing calculation tools;
 * - the on-demand `business-analysis` method skill.
 */
export function apply(ctx) {
  const registry = createBusinessAnalysisRegistry();
  registry.registerProvider({
    id: 'worldbank',
    name: 'World Bank Open Data',
    description: 'Free public macro and development indicators API; no API key required. Provided by the built-in business_macro_data tool.',
    capabilities: ['macro', 'development', 'population', 'trade', 'labor'],
  });
  ctx.provide('businessAnalysis', registry);

  for (const tool of createTools(ctx)) {
    ctx.tools.register(tool);
  }

  ctx.skills.register({
    name: 'business-analysis',
    description: 'Structured business analysis for market entry, competitor analysis, business models, financial health, growth diagnosis, and business reports: scoping, framework selection, tool usage, and report structure.',
    whenToUse: 'Use when the user asks for market entry, competitor analysis, business model analysis, financial health, business growth diagnosis, or a structured business report.',
    source: 'runtime',
    invocation: { modelInvocable: true, userInvocable: true },
    content: BUSINESS_ANALYSIS_SKILL,
  });

  registerRoutes(ctx);
}
