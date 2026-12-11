const LEGACY_GATEWAY_BASE_URL = 'https://ai-gateway.vercel.sh/v1';

export function resolveAIProviderConfig(config) {
  // Prefer the explicitly configured Groq-compatible provider key. The
  // legacy Gateway key is only a fallback for older deployments.
  const useLegacyGatewayKey = !config.AI_API_KEY && Boolean(config.AI_GATEWAY_API_KEY);
  const apiKey = config.AI_API_KEY || config.AI_GATEWAY_API_KEY;
  const baseUrl = useLegacyGatewayKey ? LEGACY_GATEWAY_BASE_URL : config.AI_BASE_URL;
  const configuredModel = config.AI_MODEL;
  const model = baseUrl === LEGACY_GATEWAY_BASE_URL && !configuredModel.includes('/')
    ? `openai/${configuredModel}`
    : configuredModel;

  return {
    apiKey,
    baseUrl,
    model,
    provider: baseUrl === LEGACY_GATEWAY_BASE_URL ? 'Vercel AI Gateway' : baseUrl === 'https://api.groq.com/openai/v1' ? 'Groq' : 'OpenAI-compatible provider'
  };
}
