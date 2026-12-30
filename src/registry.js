const PROVIDER_ID_PATTERN = /^[a-z0-9][a-z0-9._-]*$/i;

/**
 * Data-source connector registry exposed as the `businessAnalysis` Cordis service.
 *
 * The MVP ships no connector. Future connector plugins call
 * `ctx.businessAnalysis.registerProvider(...)` from their own `apply`, and
 * remove the provider with the returned disposer. Connectors remain
 * responsible for their own credentials, requests, and model-facing tools.
 */
export function createBusinessAnalysisRegistry() {
  const providers = new Map();

  return {
    /** Bump only when the provider contract changes incompatibly. */
    apiVersion: 1,

    registerProvider(provider) {
      if (!provider || typeof provider !== 'object') {
        throw new TypeError('Business-analysis provider must be an object.');
      }
      if (typeof provider.id !== 'string' || !PROVIDER_ID_PATTERN.test(provider.id)) {
        throw new TypeError('Provider "id" must start with a letter or digit and contain only letters, digits, ".", "_" or "-".');
      }
      if (typeof provider.name !== 'string' || provider.name.trim() === '') {
        throw new TypeError('Provider "name" must be a non-empty string.');
      }
      if (provider.description !== undefined && typeof provider.description !== 'string') {
        throw new TypeError('Provider "description" must be a string.');
      }
      if (provider.capabilities !== undefined
        && (!Array.isArray(provider.capabilities)
          || provider.capabilities.some((capability) => typeof capability !== 'string'))) {
        throw new TypeError('Provider "capabilities" must be an array of strings.');
      }
      if (providers.has(provider.id)) {
        throw new Error(`Business-analysis provider "${provider.id}" is already registered.`);
      }

      const stored = {
        id: provider.id,
        name: provider.name.trim(),
        description: provider.description ?? '',
        capabilities: provider.capabilities ? [...provider.capabilities] : [],
      };
      providers.set(stored.id, stored);

      return () => {
        if (providers.get(stored.id) === stored) providers.delete(stored.id);
      };
    },

    unregisterProvider(id) {
      return providers.delete(id);
    },

    getProvider(id) {
      return providers.get(id);
    },

    listProviders() {
      return [...providers.values()].map((provider) => ({
        id: provider.id,
        name: provider.name,
        description: provider.description,
        capabilities: [...provider.capabilities],
      }));
    },

    hasProvider(id) {
      return providers.has(id);
    },
  };
}
