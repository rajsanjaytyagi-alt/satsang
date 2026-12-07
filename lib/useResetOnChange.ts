import { useState } from 'react';

/** Runs `reset` (which should call the component's own state setters)
 * whenever `key` changes, during render rather than in an effect, so a form
 * re-seeds itself from props without an extra render pass. This is React's
 * "adjusting state when a prop changes" pattern:
 * https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes */
export function useResetOnChange(key: unknown, reset: () => void) {
  const [seen, setSeen] = useState(key);
  if (!Object.is(seen, key)) {
    setSeen(key);
    reset();
  }
}
