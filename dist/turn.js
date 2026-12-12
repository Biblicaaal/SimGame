import { StoryIssue, checkRepetition } from './story.js';
import { guard } from './life.js';
import { applyAction, parseAction, ACTIONS } from './engine.js';
import { resolveAction } from './ai.js';
import { applyAIOutcome } from './outcome.js';
export async function resolveTurn(state, request, config, options = {}) {
  guard(state, request);
  if (options.signal?.aborted) throw Error('Action cancelled.');
  if (config.provider === 'offline') {
    const next = applyAction(state, { ...request, type: request.type || parseAction(request.text) });
    next.pending = null;
    return next;
  }
  if (!config.proxy && !config.key && config.provider !== 'mock')
    throw Error(
      'Your AI narrator needs its API key. Reconnect it in Narrator settings. Offline mode has not been activated.',
    );
  const attempt = {
    ...request,
    text:
      request.text ||
      `${ACTIONS[request.type]?.label || 'Try something'}${request.name ? `: ${request.name} (${request.kind || 'business'})` : ''}`,
  };
  let tokens = 0,
    correction;
  for (let pass = 1; pass <= 2; pass++) {
    const outcome = await resolveAction(state, attempt, config, {
      ...options,
      correction,
      onUsage: (n) => {
        if (Number.isSafeInteger(n) && n > 0) tokens += n;
      },
    });
    if (options.signal?.aborted) throw Error('Action cancelled.');
    try {
      const next = applyAIOutcome(state, attempt, outcome);
      checkRepetition(state, next.journal.at(-1));
      next.usage.requests += pass;
      next.usage.tokens += tokens;
      return next;
    } catch (error) {
      // Only retry a content problem. No invalid draft reaches the save or the model's history.
      if (!(error instanceof StoryIssue) || pass === 2) throw error;
      correction = error.correction;
      options.onCorrection?.();
    }
  }
}
