export function isHostedEndpointConfigured(): boolean {
  return Boolean(
    process.env.WEAVER_EVAL_BASE_URL &&
      process.env.WEAVER_EVAL_MODEL &&
      process.env.WEAVER_EVAL_API_KEY,
  );
}

export default async function globalSetup(): Promise<void> {
  if (!isHostedEndpointConfigured()) {
    throw new Error(
      "Hosted model endpoint not configured. Set all three env vars before running evals:\n" +
        "\n" +
        "  WEAVER_EVAL_BASE_URL=https://openrouter.ai/api/v1\n" +
        "  WEAVER_EVAL_MODEL=anthropic/claude-haiku-4.5\n" +
        "  WEAVER_EVAL_API_KEY=<your OpenRouter key>\n" +
        "\n" +
        "Missing: " +
        [
          !process.env.WEAVER_EVAL_BASE_URL && "WEAVER_EVAL_BASE_URL",
          !process.env.WEAVER_EVAL_MODEL && "WEAVER_EVAL_MODEL",
          !process.env.WEAVER_EVAL_API_KEY && "WEAVER_EVAL_API_KEY",
        ]
          .filter(Boolean)
          .join(", "),
    );
  }
}
