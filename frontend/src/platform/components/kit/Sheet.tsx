import type { ReactNode } from 'react';

import { Modal } from '@/platform/components/Modal';

/** A titled dialog on the platform Modal. */
export function Sheet({
  title,
  onClose,
  children,
  width = 520,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Desktop max width in px. */
  width?: number;
}) {
  return (
    <Modal onClose={onClose} className="max-w-none">
      <div className="k-panel mx-auto" style={{ maxWidth: width }}>
        <div className="k-dlg-head">
          <h2>{title}</h2>
          <button type="button" className="k-x" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        {children}
      </div>
    </Modal>
  );
}
