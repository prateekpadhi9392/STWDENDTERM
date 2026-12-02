import { AlertTriangle, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Expense, formatDisplayDate, formatINR } from '../types/expense';

interface ConfirmModalProps {
  expense: Expense | null;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmModal({
  expense,
  deleting,
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  return (
    <AnimatePresence>
      {expense && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1918]/40 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white border border-[#E7E1D6] rounded-2xl shadow-xl max-w-sm w-full p-6"
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3
                    id="delete-modal-title"
                    className="font-display text-base font-semibold text-[#1A1918]"
                  >
                    Delete expense?
                  </h3>
                  <p className="text-xs text-[#78716C]">
                    This action cannot be undone.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCancel}
                disabled={deleting}
                aria-label="Close dialog"
                className="p-1.5 text-[#78716C] hover:text-[#1A1918] rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#FAF7F2] border border-[#E7E1D6] rounded-xl p-3.5 mb-5 flex items-center justify-between text-sm">
              <div>
                <div className="font-semibold text-[#1A1918]">{expense.category}</div>
                <div className="text-xs text-[#78716C]">
                  {formatDisplayDate(expense.date)}
                </div>
              </div>
              <div className="font-mono font-semibold text-[#1A1918] tabular-nums">
                {formatINR(expense.amount)}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                disabled={deleting}
                className="px-4 py-2 text-sm font-medium text-[#57534E] bg-white border border-[#E7E1D6] hover:bg-[#FAF7F2] rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={deleting}
                className="px-4 py-2 text-sm font-medium text-white bg-rose-700 hover:bg-rose-800 disabled:opacity-60 rounded-xl transition-colors"
              >
                {deleting ? 'Deleting...' : 'Delete Expense'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
