import { useCallback, useEffect, useRef, useState } from 'react';
import { announcePolite } from '../utils/announce';

/** Copies text and reports the outcome to screen readers; `copied` is true for 2 seconds. */
export default function useCopyToClipboard() {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = useCallback(async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      announcePolite('Results copied to clipboard.');
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      announcePolite('Could not access the clipboard.');
    }
  }, []);

  return [copied, copy];
}
