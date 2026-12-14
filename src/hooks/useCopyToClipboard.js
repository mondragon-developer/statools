import { useCallback, useEffect, useRef, useState } from 'react';
import { announcePolite } from '../utils/announce';

const FEEDBACK_MS = 2000;

/**
 * Copies text and reports the outcome both on screen and to screen readers.
 * Returns [status, copy]; status is 'idle', then 'copied' or 'failed' for 2 seconds.
 */
export default function useCopyToClipboard() {
  const [status, setStatus] = useState('idle');
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = useCallback(async (text) => {
    let outcome = 'copied';
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      outcome = 'failed';
    }
    setStatus(outcome);
    announcePolite(outcome === 'copied' ? 'Results copied to clipboard.' : 'Could not access the clipboard.');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus('idle'), FEEDBACK_MS);
  }, []);

  return [status, copy];
}
