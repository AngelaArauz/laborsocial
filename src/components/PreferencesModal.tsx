import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { PortalPreferences } from '../types';

interface PreferencesModalProps {
  open: boolean;
  onClose: () => void;
}

export const PreferencesModal: React.FC<PreferencesModalProps> = ({ open, onClose }) => {
  const { prefs, savePreferences } = useApp();
  const [draft, setDraft] = useState<PortalPreferences>(prefs);

  useEffect(() => {
    if (open) setDraft(prefs);
  }, [open, prefs]);

  if (!open) return null;

  const handleApply = () => {
    savePreferences(draft);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-surface-dark-menu/60 flex items-center justify-center p-4">
      <div className="bg-surface border border-outline rounded-lg max-w-md w-full p-6 shadow-xl flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-outline pb-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[22px] text-primary">tune</span>
            <h3 className="font-headline text-headline-md text-on-surface">
              Preferencias del Portal
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="text-on-surface-secondary hover:text-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="flex flex-col gap-4">
          <div>
            <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
              Tema visual
            </label>
            <select
              value={draft.theme}
              onChange={(e) =>
                setDraft((d) => ({ ...d, theme: e.target.value as 'light' | 'dark' }))
              }
              className="w-full rounded border border-outline px-3 py-2 font-body text-body-sm bg-surface"
            >
              <option value="light">Claro institucional</option>
              <option value="dark">Oscuro (descanso visual)</option>
            </select>
          </div>

          <div>
            <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
              Densidad y espacio visual
            </label>
            <select
              value={draft.density}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  density: e.target.value as PortalPreferences['density'],
                }))
              }
              className="w-full rounded border border-outline px-3 py-2 font-body text-body-sm bg-surface"
            >
              <option value="normal">Estándar institucional</option>
              <option value="spacious">Amplia y relajada</option>
              <option value="compact">Compacta (más datos en pantalla)</option>
            </select>
          </div>

          <div>
            <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
              Tamaño de texto
            </label>
            <select
              value={draft.fontSize}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  fontSize: e.target.value as PortalPreferences['fontSize'],
                }))
              }
              className="w-full rounded border border-outline px-3 py-2 font-body text-body-sm bg-surface"
            >
              <option value="normal">Normal (16 px)</option>
              <option value="large">Grande · Lectura fácil (18 px)</option>
            </select>
          </div>

          <div>
            <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
              Barra lateral al iniciar
            </label>
            <select
              value={draft.sidebar}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  sidebar: e.target.value as PortalPreferences['sidebar'],
                }))
              }
              className="w-full rounded border border-outline px-3 py-2 font-body text-body-sm bg-surface"
            >
              <option value="expanded">Expandida con etiquetas</option>
              <option value="collapsed">Contraída (solo íconos)</option>
            </select>
          </div>

          <label className="inline-flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.highBorders}
              onChange={(e) => setDraft((d) => ({ ...d, highBorders: e.target.checked }))}
              className="rounded border-outline text-primary focus:ring-primary"
            />
            <span className="font-body text-body-sm text-on-surface">
              Resaltar bordes de tarjetas y tablas
            </span>
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-outline">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded border border-outline font-label text-label-lg cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="px-5 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover cursor-pointer"
          >
            Aplicar
          </button>
        </div>
      </div>
    </div>
  );
};
