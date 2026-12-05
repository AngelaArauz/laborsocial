/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';
import { AdminPortal } from './components/AdminPortal';
import { LoginView } from './components/LoginView';
import { ProfessorPortal } from './components/ProfessorPortal';
import { StudentPortal } from './components/StudentPortal';
import { AppProvider, useApp } from './context/AppContext';

const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((t) => {
        const toneClass =
          t.type === 'success'
            ? 'bg-validated-container text-on-validated-container border-validated'
            : t.type === 'error'
              ? 'bg-rejected-container text-on-rejected-container border-rejected'
              : 'bg-primary-container text-on-primary-container border-primary';
        const iconName =
          t.type === 'success' ? 'check_circle' : t.type === 'error' ? 'error' : 'info';
        return (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto rounded-md border px-4 py-3 shadow-lg flex items-center justify-between gap-3 ${toneClass}`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="material-symbols-outlined text-[18px] shrink-0">{iconName}</span>
              <span className="font-body text-body-sm">{t.text}</span>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Cerrar notificación"
              className="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          </div>
        );
      })}
    </div>
  );
};

const PortalRouter: React.FC = () => {
  const { currentUser } = useApp();

  if (!currentUser) {
    return <LoginView />;
  }

  if (currentUser.role === 'admin') {
    return <AdminPortal />;
  }

  if (currentUser.role === 'profesor') {
    return <ProfessorPortal />;
  }

  return <StudentPortal />;
};

export default function App() {
  return (
    <AppProvider>
      <PortalRouter />
      <ToastContainer />
    </AppProvider>
  );
}
