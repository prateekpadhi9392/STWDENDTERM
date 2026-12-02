import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { ArrowUpRight, Download, FileText, Instagram, LogOut, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  OFFICIAL_INSTAGRAM,
  getInstagramProfileUrl,
  normalizeInstagramHandle,
} from '../lib/social';
import { formatINR } from '../types/expense';

interface AccountSettingsModalProps {
  open: boolean;
  user: User;
  monthlyBudget: number | null;
  instagramHandle: string;
  onSaveInstagramHandle: (handle: string) => void;
  onClose: () => void;
  onEditBudget: () => void;
  onExportCSV: () => void;
  onDownloadReport: () => void;
  onSignOut: () => void;
}

export function AccountSettingsModal({
  open,
  user,
  monthlyBudget,
  instagramHandle,
  onSaveInstagramHandle,
  onClose,
  onEditBudget,
  onExportCSV,
  onDownloadReport,
  onSignOut,
}: AccountSettingsModalProps) {
  const [imgError, setImgError] = useState(false);
  const [handleInput, setHandleInput] = useState(instagramHandle);

  useEffect(() => {
    if (open) {
      setHandleInput(instagramHandle);
    }
  }, [open, instagramHandle]);

  const initials = (user.displayName || user.email || 'BC')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#29262A]/45 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-settings-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white border border-[#E6E1D8] rounded-2xl shadow-xl max-w-md w-full p-6"
          >
            <div className="flex items-center justify-between gap-3 mb-5">
              <h2
                id="account-settings-title"
                className="font-display text-lg font-semibold text-[#29262A]"
              >
                Account &amp; Preferences
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close settings"
                className="p-1.5 text-[#6B646D] hover:text-[#29262A] rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-3.5 p-4 rounded-xl bg-[#FAF8F4] border border-[#E6E1D8] mb-5">
              {user.photoURL && !imgError ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Student profile'}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-12 h-12 rounded-full object-cover border border-[#C6A66B]"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-[#641D32]/10 text-[#641D32] font-semibold text-sm flex items-center justify-center">
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#29262A] truncate">
                  {user.displayName || 'Bennett Student'}
                </p>
                <p className="text-xs text-[#6B646D] truncate">{user.email}</p>
                <p className="text-[11px] text-[#641D32] mt-0.5">
                  Currency: Indian Rupee (₹)
                </p>
              </div>
            </div>

            <div className="space-y-2.5 mb-6">
              <div className="flex items-center justify-between p-3.5 rounded-xl border border-[#E6E1D8]">
                <div>
                  <p className="text-xs text-[#6B646D]">Monthly Budget Cap</p>
                  <p className="font-mono text-sm font-bold text-[#29262A] tabular-nums">
                    {monthlyBudget && monthlyBudget > 0
                      ? formatINR(monthlyBudget)
                      : 'Not configured'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditBudget();
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-[#641D32] bg-[#641D32]/10 hover:bg-[#641D32]/15 rounded-lg transition-colors"
                >
                  Change
                </button>
              </div>

              <div className="p-3.5 rounded-xl border border-[#E6E1D8] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Instagram className="w-4 h-4 text-[#641D32]" aria-hidden="true" />
                    <p className="text-xs font-semibold text-[#29262A]">
                      Linked Instagram
                    </p>
                  </div>
                  <a
                    href={OFFICIAL_INSTAGRAM.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#641D32] hover:underline"
                  >
                    <span>{OFFICIAL_INSTAGRAM.displayHandle}</span>
                    <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                  </a>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const cleaned = normalizeInstagramHandle(handleInput);
                    setHandleInput(cleaned);
                    onSaveInstagramHandle(cleaned);
                  }}
                  className="flex items-center gap-2"
                >
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#6B646D]">
                      @
                    </span>
                    <input
                      type="text"
                      value={handleInput}
                      onChange={(e) => setHandleInput(e.target.value)}
                      placeholder="your_instagram_handle"
                      aria-label="Your Instagram handle"
                      className="w-full pl-7 pr-3 py-1.5 text-xs text-[#29262A] bg-[#FAF8F4] border border-[#E6E1D8] rounded-lg focus:outline-none focus:border-[#641D32]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-xs font-semibold text-[#FAF8F4] bg-[#641D32] hover:bg-[#401522] rounded-lg transition-colors shrink-0"
                  >
                    {handleInput.trim() ? 'Save' : 'Reset'}
                  </button>
                </form>

                {instagramHandle && (
                  <div className="flex items-center justify-between text-[11px] text-[#6B646D]">
                    <span>Active profile link:</span>
                    <a
                      href={getInstagramProfileUrl(instagramHandle)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#641D32] hover:underline"
                    >
                      <span>@{instagramHandle}</span>
                      <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onExportCSV();
                    onClose();
                  }}
                  className="flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold text-[#29262A] bg-[#FAF8F4] hover:bg-[#F0EFED] border border-[#E6E1D8] rounded-xl transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-[#641D32]" />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDownloadReport();
                    onClose();
                  }}
                  className="flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold text-[#29262A] bg-[#FAF8F4] hover:bg-[#F0EFED] border border-[#E6E1D8] rounded-xl transition-colors"
                >
                  <FileText className="w-3.5 h-3.5 text-[#641D32]" />
                  <span>Statement</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onSignOut();
              }}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#FAF8F4] bg-[#641D32] hover:bg-[#401522] rounded-xl transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign out of Google Account</span>
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
