import React, { useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';

interface ExcelReportModalProps {
  open: boolean;
  onClose: () => void;
  variant: 'admin' | 'profesor';
}

export const ExcelReportModal: React.FC<ExcelReportModalProps> = ({ open, onClose, variant }) => {
  const { db } = useApp();
  const [copied, setCopied] = useState(false);
  const tableRef = useRef<HTMLTableElement | null>(null);

  const period = db.academicPeriod || { year: '2026', term: 'II Semestre' };
  const periodLabel = `${period.year}-${period.term.startsWith('II') ? 'II' : period.term.startsWith('I ') ? 'I' : 'V'}`;

  const profRows = useMemo(() => {
    const map = new Map<
      string,
      {
        studentName: string;
        cedula: string;
        projects: Set<string>;
        enrollStatus: string;
        totalHours: number;
        lastStatus: string;
      }
    >();
    (db.enrollments || []).forEach((e) => {
      const key = String(e.studentId || e.cedula || e.studentName || '');
      if (!map.has(key)) {
        map.set(key, {
          studentName: e.studentName || 'Estudiante',
          cedula: e.cedula || '—',
          projects: new Set(),
          enrollStatus: e.status || 'Pendiente',
          totalHours: 0,
          lastStatus: 'Sin enviar',
        });
      }
      const entry = map.get(key)!;
      if (e.projectTitle) entry.projects.add(e.projectTitle);
      const logs = (db.hourLogs || []).filter(
        (h) => h.studentId === e.studentId && h.projectTitle === e.projectTitle
      );
      entry.totalHours += logs.reduce((s, l) => s + (Number(l.hours) || 0), 0);
      if (logs.length) entry.lastStatus = logs[logs.length - 1].status;
    });
    return Array.from(map.values()).map((r) => ({
      ...r,
      projectsText: Array.from(r.projects).join(', ') || '—',
    }));
  }, [db.enrollments, db.hourLogs]);

  const adminRows = useMemo(() => {
    const map = new Map<
      string,
      {
        studentName: string;
        cedula: string;
        faculty: string;
        projects: Set<string>;
        totalHours: number;
        validatedHours: number;
      }
    >();
    (db.hourLogs || []).forEach((v) => {
      const key = String(v.studentId || v.cedula || v.studentName || '');
      if (!map.has(key)) {
        map.set(key, {
          studentName: v.studentName || 'Estudiante',
          cedula: v.cedula || '—',
          faculty: v.faculty || 'Sede Coclé',
          projects: new Set(),
          totalHours: 0,
          validatedHours: 0,
        });
      }
      const entry = map.get(key)!;
      if (v.projectTitle) entry.projects.add(v.projectTitle);
      const hrs = Number(v.hours) || 0;
      entry.totalHours += hrs;
      if (v.status === 'Validado') entry.validatedHours += hrs;
    });
    return Array.from(map.values()).map((r) => ({
      ...r,
      projectsText: Array.from(r.projects).join(', ') || '—',
      statusText:
        r.validatedHours === r.totalHours && r.totalHours > 0
          ? 'Validado'
          : r.validatedHours > 0
            ? `${r.validatedHours} h validadas`
            : 'Pendiente',
    }));
  }, [db.hourLogs]);

  if (!open) return null;

  const totalHours =
    variant === 'profesor'
      ? profRows.reduce((s, r) => s + r.totalHours, 0)
      : adminRows.reduce((s, r) => s + r.totalHours, 0);

  const rowCount = variant === 'profesor' ? profRows.length : adminRows.length;

  const handleCopyExcel = async () => {
    const lines =
      variant === 'profesor'
        ? [
            'UNIVERSIDAD DE PANAMÁ · CRU COCLÉ — REPORTE DOCENTE DE LABOR SOCIAL',
            'Estudiante\tCédula\tProyectos\tInscripción\tHoras Totales\tEstado',
            ...profRows.map(
              (r) =>
                `${r.studentName}\t${r.cedula}\t${r.projectsText}\t${r.enrollStatus}\t${r.totalHours}\t${r.lastStatus}`
            ),
            `TOTAL GENERAL\t\t\t\t${totalHours}\t${profRows.length} estudiantes`,
          ]
        : [
            'UNIVERSIDAD DE PANAMÁ · CRU COCLÉ — REPORTE CONSOLIDADO DE LABOR SOCIAL',
            'Estudiante\tCédula\tFacultad\tProyectos\tHoras Totales\tEstado',
            ...adminRows.map(
              (r) =>
                `${r.studentName}\t${r.cedula}\t${r.faculty}\t${r.projectsText}\t${r.totalHours}\t${r.statusText}`
            ),
            `TOTAL GENERAL\t\t\t\t${totalHours}\t${adminRows.length} estudiantes`,
          ];

    let ok = false;
    if (tableRef.current) {
      try {
        const range = document.createRange();
        range.selectNode(tableRef.current);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
        ok = document.execCommand('copy');
        sel?.removeAllRanges();
      } catch {
        // fallback below
      }
    }
    if (!ok && navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(lines.join('\n'));
        ok = true;
      } catch {
        // ignore
      }
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 3500);
  };

  const handleDownloadCSV = () => {
    const csvEscape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const rows =
      variant === 'profesor'
        ? [
            ['#', 'Estudiante', 'Cédula', 'Proyectos', 'Inscripción', 'Horas', 'Estado'],
            ...profRows.map((r, i) => [
              i + 1,
              r.studentName,
              r.cedula,
              r.projectsText,
              r.enrollStatus,
              r.totalHours,
              r.lastStatus,
            ]),
          ]
        : [
            ['#', 'Estudiante', 'Cédula', 'Facultad', 'Proyectos', 'Horas', 'Estado'],
            ...adminRows.map((r, i) => [
              i + 1,
              r.studentName,
              r.cedula,
              r.faculty,
              r.projectsText,
              r.totalHours,
              r.statusText,
            ]),
          ];
    const csvContent = '\uFEFF' + rows.map((row) => row.map(csvEscape).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reporte_labor_social_${variant}_${period.year}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-surface-dark-menu/60 flex items-center justify-center p-4">
      <div className="bg-surface border border-outline rounded-lg max-w-4xl w-full p-6 shadow-xl flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 border-b border-outline pb-3">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[24px] text-validated">table_view</span>
            <div>
              <h3 className="font-headline text-headline-md text-on-surface">
                Vista previa de Reporte Excel (.xlsx)
              </h3>
              <p className="font-body text-body-sm text-on-surface-secondary">
                {variant === 'profesor'
                  ? 'Listado formal de estudiantes inscritos y horas reportadas en tus proyectos.'
                  : 'Formato institucional listo para copiar y pegar en Microsoft Excel.'}
              </p>
            </div>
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

        <div className="border border-outline rounded-md overflow-x-auto bg-surface">
          <div className="bg-primary text-on-primary px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-headline text-title-md text-on-primary">
                UNIVERSIDAD DE PANAMÁ · CRU COCLÉ
              </p>
              <p className="font-body text-body-sm text-primary-container">
                {variant === 'profesor'
                  ? `Reporte Docente de Participación y Horas · Periodo ${periodLabel}`
                  : `Reporte Consolidado de Labor Social · Periodo ${periodLabel}`}
              </p>
            </div>
            <span className="font-mono text-mono-md text-primary-container">
              Generado: {new Date().toLocaleDateString('es-PA')}
            </span>
          </div>

          <table ref={tableRef} className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-secondary border-b border-outline">
                <th className="px-3 py-2 border-r border-outline font-mono text-label-sm text-on-surface-secondary text-center w-10">
                  #
                </th>
                <th className="px-3 py-2 border-r border-outline font-label text-label-sm text-on-surface uppercase">
                  A · Estudiante
                </th>
                <th className="px-3 py-2 border-r border-outline font-label text-label-sm text-on-surface uppercase">
                  B · Cédula
                </th>
                {variant === 'profesor' ? (
                  <>
                    <th className="px-3 py-2 border-r border-outline font-label text-label-sm text-on-surface uppercase">
                      C · Proyecto
                    </th>
                    <th className="px-3 py-2 border-r border-outline font-label text-label-sm text-on-surface uppercase">
                      D · Inscripción
                    </th>
                  </>
                ) : (
                  <>
                    <th className="px-3 py-2 border-r border-outline font-label text-label-sm text-on-surface uppercase">
                      C · Facultad
                    </th>
                    <th className="px-3 py-2 border-r border-outline font-label text-label-sm text-on-surface uppercase">
                      D · Proyecto
                    </th>
                  </>
                )}
                <th className="px-3 py-2 border-r border-outline font-label text-label-sm text-on-surface uppercase text-right">
                  E · Horas
                </th>
                <th className="px-3 py-2 font-label text-label-sm text-on-surface uppercase">
                  F · Estado
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline">
              {rowCount === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-6 text-center font-body text-body-sm text-on-surface-secondary"
                  >
                    {variant === 'profesor'
                      ? 'No hay estudiantes inscritos todavía para incluir en el reporte.'
                      : 'No hay registros de horas todavía para incluir en el reporte.'}
                  </td>
                </tr>
              ) : variant === 'profesor' ? (
                profRows.map((r, i) => (
                  <tr
                    key={`${r.cedula}-${i}`}
                    className={i % 2 === 1 ? 'bg-surface-secondary/50' : 'bg-surface'}
                  >
                    <td className="px-3 py-2 border-r border-outline font-mono text-label-sm text-on-surface-secondary text-center tabular-nums">
                      {i + 1}
                    </td>
                    <td className="px-3 py-2 border-r border-outline font-body text-body-sm text-on-surface font-medium">
                      {r.studentName}
                    </td>
                    <td className="px-3 py-2 border-r border-outline font-mono text-mono-md text-on-surface-secondary">
                      {r.cedula}
                    </td>
                    <td className="px-3 py-2 border-r border-outline font-body text-body-sm text-on-surface">
                      {r.projectsText}
                    </td>
                    <td className="px-3 py-2 border-r border-outline font-body text-body-sm text-on-surface-secondary">
                      {r.enrollStatus}
                    </td>
                    <td className="px-3 py-2 border-r border-outline font-label text-body-sm text-primary text-right tabular-nums font-semibold">
                      {r.totalHours} h
                    </td>
                    <td className="px-3 py-2 font-label text-label-sm text-on-surface">
                      {r.lastStatus}
                    </td>
                  </tr>
                ))
              ) : (
                adminRows.map((r, i) => (
                  <tr
                    key={`${r.cedula}-${i}`}
                    className={i % 2 === 1 ? 'bg-surface-secondary/50' : 'bg-surface'}
                  >
                    <td className="px-3 py-2 border-r border-outline font-mono text-label-sm text-on-surface-secondary text-center tabular-nums">
                      {i + 1}
                    </td>
                    <td className="px-3 py-2 border-r border-outline font-body text-body-sm text-on-surface font-medium">
                      {r.studentName}
                    </td>
                    <td className="px-3 py-2 border-r border-outline font-mono text-mono-md text-on-surface-secondary">
                      {r.cedula}
                    </td>
                    <td className="px-3 py-2 border-r border-outline font-body text-body-sm text-on-surface-secondary">
                      {r.faculty}
                    </td>
                    <td className="px-3 py-2 border-r border-outline font-body text-body-sm text-on-surface">
                      {r.projectsText}
                    </td>
                    <td className="px-3 py-2 border-r border-outline font-label text-body-sm text-primary text-right tabular-nums font-semibold">
                      {r.totalHours} h
                    </td>
                    <td className="px-3 py-2 font-label text-label-sm text-on-surface">
                      {r.statusText}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="bg-surface-secondary border-t-2 border-primary font-label">
                <td className="px-3 py-2.5 border-r border-outline text-center text-label-sm text-on-surface-secondary">
                  Σ
                </td>
                <td
                  colSpan={4}
                  className="px-3 py-2.5 border-r border-outline text-body-sm text-on-surface font-semibold"
                >
                  {variant === 'profesor'
                    ? 'TOTAL GENERAL DE HORAS REPORTADAS'
                    : 'TOTAL GENERAL DE HORAS REGISTRADAS'}
                </td>
                <td className="px-3 py-2.5 border-r border-outline text-label-lg text-primary text-right tabular-nums">
                  {totalHours} h
                </td>
                <td className="px-3 py-2.5 text-label-sm text-on-surface-secondary tabular-nums">
                  {rowCount} {rowCount === 1 ? 'estudiante' : 'estudiantes'}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {copied ? (
            <span className="font-body text-body-sm text-on-validated-container bg-validated-container px-3 py-1.5 rounded">
              Tabla copiada al portapapeles. Pégala directamente en Excel (Ctrl+V).
            </span>
          ) : (
            <span />
          )}
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded border border-outline text-on-surface font-label text-label-lg cursor-pointer"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={handleDownloadCSV}
              className="inline-flex items-center gap-2 px-4 py-2 rounded border border-outline text-primary font-label text-label-lg hover:bg-surface-secondary cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">download</span>
              <span>Descargar CSV</span>
            </button>
            <button
              type="button"
              onClick={handleCopyExcel}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-validated text-on-primary font-label text-label-lg hover:opacity-90 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">content_copy</span>
              <span>Copiar tabla para Excel</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
