/** Kept apart from the SDK code so screens can check for it without loading the SDK. */
export class AiNotConfiguredError extends Error {
  constructor() {
    super('Add your Anthropic API key in Settings → AI to enable automatic classification.')
  }
}
