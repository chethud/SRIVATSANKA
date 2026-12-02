import { useEffect, useState } from 'react';
import { getMaintenancePopup, type MaintenancePopupState } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Card } from './Layout';

const DISMISS_KEY = 'maintenance_popup_dismissed';

function formatAmount(raw: string): string {
  const n = Number(String(raw).replace(/,/g, ''));
  if (!Number.isFinite(n)) return `₹${raw}`;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(n);
}

export function MaintenancePopup() {
  const { isAuthenticated, isBilling, role } = useAuth();
  const [state, setState] = useState<MaintenancePopupState | null>(null);
  const [open, setOpen] = useState(false);
  const [showPay, setShowPay] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || isBilling || role === 'billing') {
      setOpen(false);
      return;
    }
    let cancelled = false;
    void getMaintenancePopup()
      .then((data) => {
        if (cancelled) return;
        setState(data);
        let dismissed = false;
        try {
          dismissed = sessionStorage.getItem(DISMISS_KEY) === '1';
        } catch {
          dismissed = false;
        }
        setOpen(Boolean(data.active) && !dismissed);
      })
      .catch(() => {
        if (!cancelled) setOpen(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, isBilling, role]);

  if (!open || !state) return null;

  function closeMain() {
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* ignore */
    }
    setShowPay(false);
    setOpen(false);
  }

  const amountLabel = formatAmount(state.amount);
  const upiLink = `upi://pay?pa=${encodeURIComponent(state.upiId)}&pn=${encodeURIComponent(
    state.payeeName,
  )}&am=${encodeURIComponent(String(state.amount).replace(/,/g, ''))}&cu=INR`;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="maintenance-popup-title"
    >
      <Card className="w-full max-w-md p-6 shadow-xl">
        {!showPay ? (
          <>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--primary)] mb-2">
              Monthly maintenance
            </p>
            <h2 id="maintenance-popup-title" className="text-xl font-semibold text-[var(--foreground)]">
              Maintenance payment due
            </h2>
            <p className="text-sm text-[var(--muted)] mt-2 leading-relaxed">
              Please complete this month&apos;s maintenance payment of{' '}
              <span className="font-semibold text-[var(--foreground)]">{amountLabel}</span> to keep the
              dashboard running smoothly.
            </p>
            <div className="flex flex-col sm:flex-row gap-2 mt-6">
              <button
                type="button"
                onClick={() => setShowPay(true)}
                className="flex-1 px-4 py-2.5 text-sm font-medium rounded-xl bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]"
              >
                Payment
              </button>
              <button
                type="button"
                onClick={closeMain}
                className="flex-1 px-4 py-2.5 text-sm font-medium rounded-xl border border-[var(--border)] hover:bg-[var(--sidebar-hover)]"
              >
                Close
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-3 mb-4">
              <div className="h-10 w-10 rounded-full bg-[var(--background-alt)] border border-[var(--border)] flex items-center justify-center text-sm font-bold text-[var(--muted)]">
                {(state.payeeName || 'T').trim().charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="font-semibold text-[var(--foreground)]">{state.payeeName}</p>
                <p className="text-xs text-[var(--muted)]">Scan to pay with any UPI app</p>
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-white p-4 text-center">
              <img
                src="/maintenance-upi-qr.png"
                alt={`UPI QR for ${state.payeeName}`}
                className="mx-auto w-full max-w-[260px] h-auto rounded-lg"
              />
              <p className="mt-3 text-sm text-[var(--foreground)]">
                UPI ID: <span className="font-semibold">{state.upiId}</span>
              </p>
              <p className="mt-1 text-sm text-[var(--foreground)]">
                Amount: <span className="font-semibold">{amountLabel}</span>
              </p>
            </div>
            <a
              href={upiLink}
              className="mt-4 block text-center text-sm font-medium text-[var(--primary)] hover:underline"
            >
              Open in UPI app
            </a>
            <div className="flex flex-col sm:flex-row gap-2 mt-4">
              <button
                type="button"
                onClick={() => setShowPay(false)}
                className="flex-1 px-4 py-2.5 text-sm font-medium rounded-xl border border-[var(--border)] hover:bg-[var(--sidebar-hover)]"
              >
                Back
              </button>
              <button
                type="button"
                onClick={closeMain}
                className="flex-1 px-4 py-2.5 text-sm font-medium rounded-xl bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]"
              >
                Close
              </button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
