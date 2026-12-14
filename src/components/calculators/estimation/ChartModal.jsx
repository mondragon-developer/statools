import React, { useId } from 'react';
import useFocusTrap from '../../../hooks/useFocusTrap';

/**
 * Enlarged chart in a modal dialog. Focus stays inside while it is open, Escape closes
 * it, and focus returns to the button that opened it.
 */
const ChartModal = ({ title, onClose, children }) => {
  const titleId = useId();
  const trapRef = useFocusTrap(true);

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
      onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}
    >
      <div
        ref={trapRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="bg-white rounded-lg shadow-xl p-6 w-11/12 max-w-5xl max-h-screen overflow-y-auto"
      >
        <div className="flex justify-between items-center mb-4">
          <h3 id={titleId} className="text-2xl font-bold text-darkGrey">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-darkGrey hover:text-red-700 text-2xl font-bold"
            aria-label="Close enlarged chart"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export default ChartModal;
