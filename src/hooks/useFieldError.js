import { useCallback, useState } from 'react';

/**
 * Shows one validation message for a form and ties it to the input at fault: that input
 * gets aria-invalid, is described by the message, and receives focus (WCAG 3.3.1).
 * Field ids are `${idPrefix}-${field}`, where `field` is the name an InputError carries.
 */
export default function useFieldError(idPrefix) {
  const [error, setError] = useState({ message: '', field: null });
  const errorId = `${idPrefix}-error`;

  const report = useCallback((problem) => {
    setError({ message: problem.message, field: problem.field ?? null });
    if (problem.field) document.getElementById(`${idPrefix}-${problem.field}`)?.focus();
  }, [idPrefix]);

  const clear = useCallback(() => setError({ message: '', field: null }), []);

  const fieldProps = (field) => {
    const invalid = error.field === field;
    return {
      id: `${idPrefix}-${field}`,
      'aria-invalid': invalid ? true : undefined,
      'aria-describedby': invalid ? errorId : undefined,
      // Important, so it wins over the input's normal border colour.
      className: invalid ? '!border-red-700' : '',
    };
  };

  return { message: error.message, errorId, report, clear, fieldProps };
}
