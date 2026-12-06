import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  getDegreeLevels,
  getInitials,
  getRequiredHoursForStudent,
  matchDegreeLevelForCareer,
  normalizeText,
  triggerDirectDownload,
} from '../data/initialData';
import { Certificate, Faculty } from '../types';
import { ExcelReportModal } from './ExcelReportModal';
import { PreferencesModal } from './PreferencesModal';

type AdminTab =
  | 'dashboard'
  | 'validacion'
  | 'facultades'
  | 'usuarios'
  | 'certificados'
  | 'avisos'
  | 'perfil';

export const AdminPortal: React.FC = () => {
  const { db, currentUser, prefs, updateDB, setCurrentUser, logout, showToast } = useApp();

  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(prefs.sidebar === 'collapsed');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [prefsModalOpen, setPrefsModalOpen] = useState(false);
  const [excelModalOpen, setExcelModalOpen] = useState(false);

  // Validation tab
  const [facultyFilter, setFacultyFilter] = useState('all');
  const [selectedValIds, setSelectedValIds] = useState<number[]>([]);
  const [rejectTargetId, setRejectTargetId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Faculties tab
  const [newLevelName, setNewLevelName] = useState('');
  const [newLevelHours, setNewLevelHours] = useState(130);
  const [newFacName, setNewFacName] = useState('');
  const [newFacCareers, setNewFacCareers] = useState('');
  const [newFacHours, setNewFacHours] = useState(130);
  const [editingFacultyIdx, setEditingFacultyIdx] = useState<number | null>(null);
  const [editFacName, setEditFacName] = useState('');
  const [editFacCareers, setEditFacCareers] = useState('');

  // Certificates tab
  const [certModalData, setCertModalData] = useState<Certificate | null>(null);

  // Announcements tab
  const [msgAudience, setMsgAudience] = useState<'ambos' | 'profesores' | 'estudiantes'>('ambos');
  const [msgTitle, setMsgTitle] = useState('');
  const [msgBody, setMsgBody] = useState('');
  const [msgSentFeedback, setMsgSentFeedback] = useState(false);

  // Admin Profile form
  const adminUser =
    db.users.find((u) => u.role === 'admin') ||
    currentUser || {
      id: 1,
      name: 'Ana María Morales',
      email: 'admin.cocle@up.ac.pa',
      cedula: '2-700-0001',
      faculty: 'Administración General',
      indice: 'Coordinadora Sede Coclé',
      password: '',
      role: 'admin' as const,
      active: true,
    };

  const [admName, setAdmName] = useState(adminUser.name || '');
  const [admCedula, setAdmCedula] = useState(adminUser.cedula || '');
  const [admEmail, setAdmEmail] = useState(adminUser.email || '');
  const [admCargo, setAdmCargo] = useState(adminUser.indice || '');
  const [admPassword, setAdmPassword] = useState(adminUser.password || '');
  const [showAdmPass, setShowAdmPass] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  useEffect(() => {
    setSidebarCollapsed(prefs.sidebar === 'collapsed');
  }, [prefs.sidebar]);

  useEffect(() => {
    setAdmName(adminUser.name || '');
    setAdmCedula(adminUser.cedula || '');
    setAdmEmail(adminUser.email || '');
    setAdmCargo(adminUser.indice || '');
    setAdmPassword(adminUser.password || '');
  }, [adminUser.name, adminUser.cedula, adminUser.email, adminUser.indice, adminUser.password]);

  const period = db.academicPeriod || { year: '2026', term: 'II Semestre' };
  const activeFaculties = (db.faculties || []).filter((f) => f.active !== false);
  const degreeLevels = getDegreeLevels(db);
  const tecLvl = degreeLevels.find((l) => normalizeText(l.name).includes('tecnic'));
  const licLvl = degreeLevels.find((l) => normalizeText(l.name).startsWith('lic')) ||
    degreeLevels[0] || { hours: 130 };

  const students = useMemo(() => db.users.filter((u) => u.role === 'estudiante'), [db.users]);
  const validatedLogs = useMemo(
    () => db.hourLogs.filter((h) => h.status === 'Validado'),
    [db.hourLogs]
  );
  const pendingLogs = useMemo(
    () => db.hourLogs.filter((h) => h.status === 'Pendiente'),
    [db.hourLogs]
  );
  const validatedHours = validatedLogs.reduce((s, h) => s + (Number(h.hours) || 0), 0);
  const pendingHours = pendingLogs.reduce((s, h) => s + (Number(h.hours) || 0), 0);
  const activeProjectsCount = db.projects.filter((p) => p.status !== 'Pausado').length;

  const facultyBars = useMemo(() => {
    const byFac: Record<string, number> = {};
    validatedLogs.forEach((h) => {
      const fac = h.faculty || 'Sede Coclé';
      byFac[fac] = (byFac[fac] || 0) + (Number(h.hours) || 0);
    });
    const entries = Object.entries(byFac)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const maxH = Math.max(...entries.map((e) => e[1]), 1);
    return { entries, maxH };
  }, [validatedLogs]);

  const profNotifs = useMemo(
    () => (db.adminNotifications || []).filter((n) => n.role === 'profesor'),
    [db.adminNotifications]
  );
  const unreadNotifCount = profNotifs.filter((n) => !n.read).length;

  const filteredValidations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return db.hourLogs.filter((v) => {
      if (v.status === 'Enviado a Profesor') return false;
      if (facultyFilter !== 'all' && v.faculty !== facultyFilter) return false;
      if (q) {
        const hay = `${v.studentName} ${v.cedula} ${v.professorName} ${v.projectTitle}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [db.hourLogs, facultyFilter, searchQuery]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return db.users;
    return db.users.filter((u) =>
      `${u.name} ${u.cedula} ${u.email} ${u.faculty} ${u.role}`.toLowerCase().includes(q)
    );
  }, [db.users, searchQuery]);

  const handleUpdatePeriod = (year: string, term: string) => {
    updateDB((prev) => ({ ...prev, academicPeriod: { year, term } }));
  };

  const handleMarkNotifsRead = () => {
    updateDB((prev) => ({
      ...prev,
      adminNotifications: (prev.adminNotifications || []).map((n) =>
        n.role === 'profesor' ? { ...n, read: true } : n
      ),
    }));
  };

  const handleValidateOne = (id: number) => {
    updateDB((prev) => ({
      ...prev,
      hourLogs: prev.hourLogs.map((v) => (v.id === id ? { ...v, status: 'Validado' } : v)),
    }));
    showToast('Registro de horas validado.', 'success');
  };

  const handleBatchValidate = () => {
    if (selectedValIds.length === 0) {
      showToast('Selecciona al menos un registro para validar.', 'info');
      return;
    }
    const setIds = new Set(selectedValIds);
    updateDB((prev) => ({
      ...prev,
      hourLogs: prev.hourLogs.map((v) => (setIds.has(v.id) ? { ...v, status: 'Validado' } : v)),
    }));
    setSelectedValIds([]);
    showToast(`${setIds.size} registro(s) validados en lote.`, 'success');
  };

  const handleToggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedValIds(filteredValidations.map((v) => v.id));
    } else {
      setSelectedValIds([]);
    }
  };

  const handleDeleteEvidence = (id: number) => {
    if (!window.confirm('¿Deseas eliminar este registro de evidencia permanentemente?')) return;
    updateDB((prev) => ({
      ...prev,
      hourLogs: (prev.hourLogs || []).filter((h) => h.id !== id),
    }));
    setSelectedValIds((prev) => prev.filter((valId) => valId !== id));
    showToast('Evidencia eliminada correctamente.', 'info');
  };

  const handleBatchDeleteEvidences = () => {
    if (selectedValIds.length === 0) {
      showToast('Selecciona al menos un registro para eliminar.', 'info');
      return;
    }
    if (!window.confirm(`¿Deseas eliminar permanentemente los ${selectedValIds.length} registros seleccionados?`)) return;
    const setIds = new Set(selectedValIds);
    updateDB((prev) => ({
      ...prev,
      hourLogs: (prev.hourLogs || []).filter((h) => !setIds.has(h.id)),
    }));
    setSelectedValIds([]);
    showToast(`${setIds.size} evidencia(s) eliminada(s).`, 'info');
  };

  const handleConfirmReject = () => {
    const reason = rejectReason.trim();
    if (!reason) {
      showToast('La observación es obligatoria al rechazar.', 'error');
      return;
    }
    if (rejectTargetId === null) return;
    updateDB((prev) => ({
      ...prev,
      hourLogs: prev.hourLogs.map((v) =>
        v.id === rejectTargetId ? { ...v, status: 'Rechazado', rejectReason: reason } : v
      ),
    }));
    setRejectTargetId(null);
    setRejectReason('');
    showToast('Registro marcado como rechazado con observación.', 'info');
  };

  const handleAddDegreeLevel = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newLevelName.trim();
    const hours = Math.max(10, Number(newLevelHours) || 130);
    if (!name) return;
    if (degreeLevels.some((l) => normalizeText(l.name) === normalizeText(name))) {
      showToast('Ya existe un nivel académico con ese nombre.', 'error');
      return;
    }
    updateDB((prev) => ({
      ...prev,
      degreeLevels: [...getDegreeLevels(prev), { name, hours }],
    }));
    setNewLevelName('');
    setNewLevelHours(130);
    showToast(`Nivel "${name}" añadido.`, 'success');
  };

  const handleUpdateDegreeLevelHours = (idx: number, val: number) => {
    const hours = Math.max(10, Number(val) || 130);
    updateDB((prev) => {
      const levels = [...getDegreeLevels(prev)];
      if (!levels[idx]) return prev;
      levels[idx] = { ...levels[idx], hours };
      return { ...prev, degreeLevels: levels };
    });
  };

  const handleDeleteDegreeLevel = (idx: number) => {
    updateDB((prev) => {
      const levels = [...getDegreeLevels(prev)];
      levels.splice(idx, 1);
      return { ...prev, degreeLevels: levels };
    });
  };

  const handleAddFaculty = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newFacName.trim();
    const careersInput = newFacCareers.trim();
    const requiredHours = Math.max(10, Number(newFacHours) || 130);
    if (!name || !careersInput) return;

    const newCareersList = careersInput
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);

    updateDB((prev) => {
      const faculties: Faculty[] = [...(prev.faculties || [])];
      const careerHours = { ...(prev.careerHours || {}) };
      newCareersList.forEach((c) => {
        careerHours[c] = requiredHours;
      });

      const existingIdx = faculties.findIndex((f) => f.name.toLowerCase() === name.toLowerCase());
      if (existingIdx >= 0) {
        const existing = faculties[existingIdx];
        const curCareers = (existing.careers || '')
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean);
        newCareersList.forEach((c) => {
          if (!curCareers.some((ec) => ec.toLowerCase() === c.toLowerCase())) curCareers.push(c);
        });
        faculties[existingIdx] = { ...existing, careers: curCareers.join(', ') };
      } else {
        faculties.push({
          name,
          careers: newCareersList.join(', '),
          requiredHours,
          active: true,
        });
      }

      return { ...prev, faculties, careerHours };
    });

    setNewFacName('');
    setNewFacCareers('');
    setNewFacHours(130);
    showToast('Catálogo de facultades y carreras actualizado.', 'success');
  };

  const handleUpdateFacultyHours = (idx: number, val: number) => {
    const hrs = Math.max(10, Number(val) || 130);
    updateDB((prev) => ({
      ...prev,
      faculties: prev.faculties.map((f, i) => (i === idx ? { ...f, requiredHours: hrs } : f)),
    }));
  };

  const handleToggleFaculty = (idx: number) => {
    updateDB((prev) => ({
      ...prev,
      faculties: prev.faculties.map((f, i) => (i === idx ? { ...f, active: !f.active } : f)),
    }));
  };

  const openEditFacultyModal = (idx: number) => {
    const f = db.faculties[idx];
    if (!f) return;
    setEditingFacultyIdx(idx);
    setEditFacName(f.name);
    setEditFacCareers(f.careers || '');
  };

  const handleSaveEditedFaculty = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingFacultyIdx === null || !editFacName.trim()) return;
    updateDB((prev) => ({
      ...prev,
      faculties: prev.faculties.map((f, i) =>
        i === editingFacultyIdx
          ? {
              ...f,
              name: editFacName.trim(),
              careers: editFacCareers.trim() || 'Por definir',
            }
          : f
      ),
    }));
    setEditingFacultyIdx(null);
    showToast('Facultad actualizada.', 'success');
  };

  const handleDeleteFaculty = (idx: number) => {
    updateDB((prev) => ({
      ...prev,
      faculties: prev.faculties.filter((_, i) => i !== idx),
    }));
    showToast('Facultad eliminada del catálogo.', 'info');
  };

  const handleUploadFinalReportExample = (file?: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      updateDB((prev) => ({
        ...prev,
        finalReportExample: {
          fileName: file.name,
          dataUrl: String(ev.target?.result || ''),
          date: new Date().toLocaleDateString('es-PA'),
        },
      }));
      showToast('Ejemplo de Informe Final publicado para los estudiantes.', 'success');
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteFinalReportExample = () => {
    updateDB((prev) => {
      const copy = { ...prev };
      delete copy.finalReportExample;
      return copy;
    });
    showToast('Ejemplo eliminado.', 'info');
  };

  const handleUpdateStudentReqHours = (studentId: number, val: number) => {
    const req = Math.max(10, Number(val) || 130);
    updateDB((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === studentId ? { ...u, requiredHours: req } : u)),
    }));
  };

  const handleUploadStudentCert = (studentId: number, file?: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const pdfDataUrl = String(ev.target?.result || '');
      const st = db.users.find((u) => u.id === studentId);
      if (!st) return;
      const valHours = db.hourLogs
        .filter(
          (h) =>
            h.status === 'Validado' &&
            ((st.id && h.studentId === st.id) ||
              (st.cedula && h.cedula === st.cedula) ||
              h.studentName === st.name)
        )
        .reduce((s, h) => s + (Number(h.hours) || 0), 0);

      const certObj: Certificate = {
        id: Date.now(),
        studentId: st.id,
        studentName: st.name,
        cedula: st.cedula || '—',
        faculty: st.faculty || 'Sede Coclé',
        hours: `${valHours} h`,
        folio: `UP-COCLE-${new Date().getFullYear()}-${String(st.id).slice(-4)}`,
        fileName: file.name,
        pdfDataUrl,
        sent: false,
        sentDate: '',
      };

      updateDB((prev) => {
        const certs = [...(prev.certificates || [])];
        const idx = certs.findIndex((c) => c.studentId === st.id);
        if (idx >= 0) certs[idx] = certObj;
        else certs.push(certObj);
        return { ...prev, certificates: certs };
      });
      showToast(`Certificado PDF cargado para ${st.name}.`, 'success');
    };
    reader.readAsDataURL(file);
  };

  const handleSendStudentCert = (studentId: number) => {
    let sentCert: Certificate | null = null;
    updateDB((prev) => ({
      ...prev,
      certificates: (prev.certificates || []).map((c) => {
        if (c.studentId === studentId) {
          sentCert = { ...c, sent: true, sentDate: new Date().toLocaleDateString('es-PA') };
          return sentCert;
        }
        return c;
      }),
    }));
    if (sentCert) setCertModalData(sentCert);
    showToast('Certificado oficial enviado al estudiante.', 'success');
  };

  const handleSendAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgTitle.trim() || !msgBody.trim()) return;
    updateDB((prev) => ({
      ...prev,
      announcements: [
        {
          id: Date.now(),
          audience: msgAudience,
          title: msgTitle.trim(),
          body: msgBody.trim(),
          sender: adminUser.name || 'Administración',
          senderRole: 'admin',
          date: new Date().toLocaleDateString('es-PA', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }),
          readByProf: false,
          readByEst: false,
        },
        ...(prev.announcements || []),
      ],
    }));
    setMsgTitle('');
    setMsgBody('');
    setMsgSentFeedback(true);
    setTimeout(() => setMsgSentFeedback(false), 3000);
    showToast('Aviso institucional enviado.', 'success');
  };

  const handleDeleteAnnouncement = (id: number) => {
    updateDB((prev) => ({
      ...prev,
      announcements: (prev.announcements || []).filter((a) => a.id !== id),
    }));
  };

  const handleSaveAdminProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = admEmail.trim().toLowerCase();
    if (!cleanEmail.endsWith('@up.ac.pa')) {
      showToast('El correo institucional debe terminar en @up.ac.pa', 'error');
      return;
    }
    const updated = {
      ...adminUser,
      name: admName.trim(),
      cedula: admCedula.trim(),
      email: cleanEmail,
      indice: admCargo.trim(),
      ...(admPassword ? { password: admPassword } : {}),
    };
    updateDB((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.role === 'admin' && u.id === adminUser.id ? updated : u)),
    }));
    if (currentUser?.role === 'admin') {
      setCurrentUser(updated);
    }
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 3500);
    showToast('Perfil actualizado correctamente.', 'success');
  };

  const densityClass =
    prefs.density === 'compact'
      ? 'p-4 gap-4'
      : prefs.density === 'spacious'
        ? 'p-8 gap-8'
        : 'p-6 gap-6';
  const cardBorderClass = prefs.highBorders ? 'border-2' : 'border';

  const titles: Record<AdminTab, string> = {
    dashboard: 'Panel de Control',
    validacion: 'Validación de Horas por Profesor',
    facultades: 'Catálogo de Facultades (UP)',
    usuarios: 'Gestión de Usuarios',
    certificados: 'Emisión de Certificados',
    avisos: 'Avisos y Mensajería Institucional',
    perfil: 'Mi Perfil',
  };

  const initials = getInitials(adminUser.name, 'AM');

  return (
    <div className="bg-surface-secondary text-on-surface font-body min-h-screen w-full max-w-full overflow-x-hidden flex flex-col lg:flex-row">
      {/* Fondo oscuro para menú móvil */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Barra lateral fija azul marino / Drawer móvil */}
      <aside
        className={`${
          sidebarCollapsed ? 'w-20' : 'w-64'
        } bg-primary text-on-primary fixed inset-y-0 left-0 z-50 transform ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 h-screen flex flex-col justify-between shrink-0 transition-all duration-200 shadow-xl lg:shadow-none`}
      >
        <div>
          <div className="h-16 px-5 flex items-center justify-between border-b border-primary-hover">
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="w-9 h-9 rounded-full bg-surface text-primary flex items-center justify-center font-headline font-bold text-title-md shrink-0">
                UP
              </div>
              {!sidebarCollapsed && (
                <div className="overflow-hidden">
                  <p className="font-headline text-label-lg text-on-primary leading-tight whitespace-nowrap">
                    UP Labor Social
                  </p>
                  <p className="font-body text-label-sm text-primary-container whitespace-nowrap">
                    Sede Coclé
                  </p>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Cerrar menú"
              className="lg:hidden text-on-primary hover:text-primary-container cursor-pointer"
            >
              <span className="material-symbols-outlined text-[22px]">close</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label="Colapsar barra lateral"
            className="hidden lg:flex absolute -right-3.5 top-24 w-7 h-7 rounded-full bg-surface border border-outline text-primary shadow-md items-center justify-center hover:bg-primary-container cursor-pointer z-40"
          >
            <span className="material-symbols-outlined text-[16px]">
              {sidebarCollapsed ? 'chevron_right' : 'chevron_left'}
            </span>
          </button>

          <nav aria-label="Navegación Administrador" className="p-3 flex flex-col gap-1">
            {[
              { id: 'dashboard' as AdminTab, icon: 'dashboard', label: 'Dashboard' },
              { id: 'validacion' as AdminTab, icon: 'fact_check', label: 'Horas por profesor' },
              { id: 'facultades' as AdminTab, icon: 'account_balance', label: 'Facultades' },
              { id: 'usuarios' as AdminTab, icon: 'group_add', label: 'Usuarios' },
              {
                id: 'certificados' as AdminTab,
                icon: 'workspace_premium',
                label: 'Certificados',
              },
              { id: 'avisos' as AdminTab, icon: 'campaign', label: 'Avisos y mensajería' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded font-label text-label-lg transition-colors cursor-pointer ${
                  activeTab === item.id
                    ? 'bg-primary-hover text-on-primary'
                    : 'hover:bg-primary-hover text-on-primary'
                }`}
              >
                <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
                  {item.icon}
                </span>
                {!sidebarCollapsed && <span className="whitespace-nowrap">{item.label}</span>}
              </button>
            ))}
          </nav>
        </div>
      </aside>

      {/* Contenedor principal */}
      <div className={`flex-1 flex flex-col min-w-0 w-full transition-all duration-200 ${sidebarCollapsed ? 'lg:pl-20' : 'lg:pl-64'}`}>
        {/* Header blanco superior */}
        <header className="sticky top-0 z-30 h-16 bg-surface border-b border-outline px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 w-full min-w-0">
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menú"
              className="lg:hidden w-9 h-9 rounded-full text-on-surface-secondary hover:bg-surface-secondary hover:text-primary flex items-center justify-center cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-[24px]">menu</span>
            </button>
          </div>
          <div className="flex-1 min-w-0 flex items-center justify-center px-1">
            {searchOpen ? (
              <div className="w-full max-w-md flex items-center gap-2">
                <input
                  type="search"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar estudiante, cédula..."
                  className="w-full rounded border border-outline bg-surface px-3 py-1.5 font-body text-body-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    setSearchQuery('');
                  }}
                  aria-label="Cerrar búsqueda"
                  className="text-on-surface-secondary hover:text-on-surface cursor-pointer shrink-0"
                >
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>
            ) : (
              <span className="font-headline text-title-sm sm:text-title-md text-primary truncate text-center block max-w-full">
                Portal Administrador <span className="hidden sm:inline">· {adminUser.faculty || 'Administración General'}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={() => {
                setSearchOpen((s) => !s);
                setNotifMenuOpen(false);
                setProfileMenuOpen(false);
              }}
              aria-label="Buscar"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full text-on-surface-secondary hover:bg-surface-secondary hover:text-primary flex items-center justify-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">search</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setNotifMenuOpen((n) => !n);
                setProfileMenuOpen(false);
              }}
              aria-label="Notificaciones"
              className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-full text-on-surface-secondary hover:bg-surface-secondary hover:text-primary flex items-center justify-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">notifications</span>
              {unreadNotifCount > 0 && (
                <span className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-rejected text-on-primary font-label text-[10px] flex items-center justify-center tabular-nums">
                  {unreadNotifCount}
                </span>
              )}
            </button>

            {notifMenuOpen && (
              <div className="absolute right-0 sm:right-14 top-14 w-72 sm:w-80 max-w-[calc(100vw-2rem)] rounded-md bg-surface border border-outline shadow-xl py-2 z-50">
                <div className="px-4 py-2.5 border-b border-outline flex items-center justify-between gap-2">
                  <span className="font-label text-label-lg text-on-surface">
                    Notificaciones de Profesores
                  </span>
                  <button
                    type="button"
                    onClick={handleMarkNotifsRead}
                    className="font-label text-label-sm text-primary hover:underline cursor-pointer"
                  >
                    Marcar leídas
                  </button>
                </div>
                <div className="divide-y divide-outline max-h-80 overflow-y-auto">
                  {profNotifs.length === 0 ? (
                    <p className="px-4 py-4 font-body text-body-sm text-on-surface-secondary text-center">
                      Sin notificaciones de profesores todavía.
                    </p>
                  ) : (
                    profNotifs.slice(0, 12).map((n) => (
                      <div
                        key={n.id}
                        className={`px-4 py-3 ${n.read ? 'bg-surface' : 'bg-primary-container/25'}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-label text-label-sm text-primary">
                            {n.professorName || 'Profesor'}
                          </span>
                          <span className="font-mono text-[11px] text-on-surface-secondary">
                            {n.date || ''}
                          </span>
                        </div>
                        <p className="font-body text-body-sm text-on-surface-secondary mt-0.5">
                          Validó y envió {n.hours || 0} h de{' '}
                          <strong>{n.studentName || 'Estudiante'}</strong> (
                          {n.projectTitle || 'Proyecto'})
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('avisos')}
              aria-label="Mensajes"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full text-on-surface-secondary hover:bg-surface-secondary hover:text-primary flex items-center justify-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">chat_bubble_outline</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setProfileMenuOpen((p) => !p);
                setNotifMenuOpen(false);
              }}
              aria-label="Menú de perfil"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-primary text-on-primary font-label text-label-sm sm:text-label-lg flex items-center justify-center hover:bg-primary-hover cursor-pointer"
            >
              <span>{initials}</span>
            </button>

            {profileMenuOpen && (
              <div className="absolute right-0 top-14 w-60 sm:w-64 max-w-[calc(100vw-2rem)] rounded-md bg-surface-dark-menu text-on-surface-dark-menu shadow-xl py-2 z-50">
                <div className="px-4 py-3 border-b border-on-surface-secondary/30">
                  <p className="font-label text-label-lg text-on-surface-dark-menu">
                    {adminUser.name}
                  </p>
                  <p className="font-body text-body-sm text-outline truncate">{adminUser.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('perfil');
                    setProfileMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-2 text-body-sm hover:bg-primary text-left transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">person</span>
                  <span>Perfil</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPrefsModalOpen(true);
                    setProfileMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-2 text-body-sm hover:bg-primary text-left transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">tune</span>
                  <span>Preferencias</span>
                </button>
                <div className="mt-1 pt-1 border-t border-on-surface-secondary/30">
                  <button
                    type="button"
                    onClick={logout}
                    className="w-full flex items-center gap-3 px-4 py-2 text-body-sm text-rejected-container hover:bg-rejected text-left transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">logout</span>
                    <span>Cerrar sesión</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Banner superior azul marino con borde inferior curvo */}
        <div className="bg-primary text-on-primary px-4 sm:px-6 pt-5 pb-6 sm:pb-8 rounded-b-xl w-full">
          <div className="max-w-7xl w-full mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              {activeTab === 'dashboard' && (
                <p className="font-label text-label-sm text-primary-container uppercase tracking-wide truncate">
                  Portal Administrador · Periodo {period.year} · {period.term}
                </p>
              )}
              <h1 className="font-headline text-headline-lg sm:text-display-lg text-on-primary mt-1">
                {titles[activeTab]}
              </h1>
              <div className="w-16 h-1 bg-surface rounded-full mt-2" />
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {activeTab === 'dashboard' && (
                <div className="inline-flex items-center gap-2 bg-primary-hover border border-on-primary/30 rounded px-2.5 sm:px-3 py-1.5 sm:py-2">
                  <span className="font-label text-label-sm text-primary-container">Periodo:</span>
                  <select
                    value={period.year}
                    onChange={(e) => handleUpdatePeriod(e.target.value, period.term)}
                    aria-label="Año académico"
                    className="bg-transparent text-on-primary font-label text-label-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded cursor-pointer"
                  >
                    {['2025', '2026', '2027', '2028'].map((yr) => (
                      <option key={yr} value={yr} className="text-on-surface">
                        {yr}
                      </option>
                    ))}
                  </select>
                  <select
                    value={period.term}
                    onChange={(e) => handleUpdatePeriod(period.year, e.target.value)}
                    aria-label="Periodo académico"
                    className="bg-transparent text-on-primary font-label text-label-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded cursor-pointer"
                  >
                    {['Verano', 'I Semestre', 'II Semestre'].map((t) => (
                      <option key={t} value={t} className="text-on-surface">
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="button"
                onClick={() => setExcelModalOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded bg-surface text-primary font-label text-label-sm sm:text-label-lg hover:bg-primary-container transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  table_view
                </span>
                <span>Exportar Excel</span>
              </button>
            </div>
          </div>
        </div>

        {/* Área de contenido */}
        <main className={`flex-1 max-w-7xl w-full mx-auto flex flex-col min-w-0 px-4 sm:px-6 py-5 sm:py-6 gap-6`}>
          {/* TAB 1: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <section className="flex flex-col gap-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <article
                  className={`bg-surface ${cardBorderClass} border-outline rounded-md p-5 shadow-sm flex flex-col gap-2`}
                >
                  <span className="font-body text-body-sm text-on-surface-secondary">
                    Estudiantes inscritos
                  </span>
                  <p className="font-headline text-headline-lg text-on-surface tabular-nums">
                    {students.length}
                  </p>
                  <span className="font-label text-label-sm text-primary">Sede Coclé activos</span>
                </article>
                <article
                  className={`bg-surface ${cardBorderClass} border-outline rounded-md p-5 shadow-sm flex flex-col gap-2`}
                >
                  <span className="font-body text-body-sm text-on-surface-secondary">
                    Horas validadas
                  </span>
                  <p className="font-headline text-headline-lg text-validated tabular-nums">
                    {validatedHours} h
                  </p>
                  <span className="font-label text-label-sm text-on-surface-secondary">
                    Aprobadas en sistema
                  </span>
                </article>
                <article
                  className={`bg-surface ${cardBorderClass} border-outline rounded-md p-5 shadow-sm flex flex-col gap-2`}
                >
                  <span className="font-body text-body-sm text-on-surface-secondary">
                    Pendientes de validar
                  </span>
                  <p className="font-headline text-headline-lg text-on-pending-container dark:text-pending tabular-nums">
                    {pendingHours} h
                  </p>
                  <span className="font-label text-label-sm text-on-surface-secondary tabular-nums">
                    {pendingLogs.length} registros en espera
                  </span>
                </article>
                <article
                  className={`bg-surface ${cardBorderClass} border-outline rounded-md p-5 shadow-sm flex flex-col gap-2`}
                >
                  <span className="font-body text-body-sm text-on-surface-secondary">
                    Certificados emitidos
                  </span>
                  <p className="font-headline text-headline-lg text-primary tabular-nums">
                    {db.certificates.length}
                  </p>
                  <span className="font-label text-label-sm text-on-surface-secondary">
                    Requisito completado
                  </span>
                </article>
                <article
                  className={`bg-surface ${cardBorderClass} border-outline rounded-md p-5 shadow-sm flex flex-col gap-2`}
                >
                  <span className="font-body text-body-sm text-on-surface-secondary">
                    Proyectos activos
                  </span>
                  <p className="font-headline text-headline-lg text-on-surface tabular-nums">
                    {activeProjectsCount}
                  </p>
                  <span className="font-label text-label-sm text-on-surface-secondary">
                    En Sede Coclé
                  </span>
                </article>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <article
                  className={`bg-surface ${cardBorderClass} border-outline rounded-md p-6 shadow-sm flex flex-col gap-4`}
                >
                  <div>
                    <h2 className="font-headline text-headline-md text-on-surface">
                      Horas validadas por facultad
                    </h2>
                    <div className="w-10 h-1 bg-primary rounded-full mt-1.5" />
                  </div>
                  <div className="flex flex-col gap-3">
                    {facultyBars.entries.length === 0 ? (
                      <p className="font-body text-body-sm text-on-surface-secondary">
                        Aún no hay horas validadas por facultad. Cuando valides registros aparecerán
                        aquí.
                      </p>
                    ) : (
                      facultyBars.entries.map(([fac, hrs]) => {
                        const pct = Math.round((hrs / facultyBars.maxH) * 100);
                        return (
                          <div key={fac}>
                            <div className="flex justify-between text-body-sm mb-1 gap-2">
                              <span className="truncate">{fac}</span>
                              <span className="font-label tabular-nums shrink-0">{hrs} h</span>
                            </div>
                            <div className="w-full h-2.5 bg-surface-secondary rounded-full overflow-hidden">
                              <div
                                className="h-full bg-primary rounded-full"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </article>

                <article
                  className={`bg-surface ${cardBorderClass} border-outline rounded-md p-6 shadow-sm flex flex-col gap-4`}
                >
                  <div>
                    <h2 className="font-headline text-headline-md text-on-surface">
                      Actividad mensual de horas ({period.year})
                    </h2>
                    <div className="w-10 h-1 bg-primary rounded-full mt-1.5" />
                  </div>
                  <div className="flex-1 flex items-end justify-between gap-3 pt-6 pb-2 min-h-[180px]">
                    <div className="flex-1 flex flex-col items-center gap-2">
                      <div className="w-full bg-primary-container rounded-t h-16" />
                      <span className="text-label-sm text-on-surface-secondary">Jul</span>
                    </div>
                    <div className="flex-1 flex flex-col items-center gap-2">
                      <div className="w-full bg-primary-container rounded-t h-24" />
                      <span className="text-label-sm text-on-surface-secondary">Ago</span>
                    </div>
                    <div className="flex-1 flex flex-col items-center gap-2">
                      <div className="w-full bg-primary rounded-t h-28" />
                      <span className="text-label-sm text-on-surface-secondary">Sep</span>
                    </div>
                    <div className="flex-1 flex flex-col items-center gap-2">
                      <div className="w-full bg-primary rounded-t h-36" />
                      <span className="text-label-sm text-on-surface-secondary">Oct</span>
                    </div>
                    <div className="flex-1 flex flex-col items-center gap-2">
                      <div className="w-full bg-validated rounded-t h-40" />
                      <span className="text-label-sm text-on-surface font-semibold">Nov</span>
                    </div>
                  </div>
                </article>
              </div>
            </section>
          )}

          {/* TAB 2: HORAS POR PROFESOR Y VALIDACIÓN EN LOTE */}
          {activeTab === 'validacion' && (
            <section className="flex flex-col gap-6">
              <div
                className={`bg-surface ${cardBorderClass} border-outline rounded-md p-5 shadow-sm flex flex-wrap items-center justify-between gap-4`}
              >
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={facultyFilter}
                    onChange={(e) => setFacultyFilter(e.target.value)}
                    className="rounded border border-outline bg-surface px-3 py-2 font-body text-body-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                  >
                    <option value="all">Todas las facultades</option>
                    {activeFaculties.map((f) => (
                      <option key={f.name} value={f.name}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleBatchValidate}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded bg-validated text-on-primary font-label text-label-lg hover:opacity-90 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">done_all</span>
                    <span>Validar seleccionados</span>
                  </button>
                  {selectedValIds.length > 0 && (
                    <button
                      type="button"
                      onClick={handleBatchDeleteEvidences}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-rejected/40 text-rejected hover:bg-rejected-container/30 font-label text-label-md cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                      <span>Borrar ({selectedValIds.length})</span>
                    </button>
                  )}
                </div>
              </div>

              <div
                className={`bg-surface ${cardBorderClass} border-outline rounded-md overflow-x-auto shadow-sm`}
              >
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-secondary border-b border-outline">
                      <th className="px-4 py-3 w-10">
                        <input
                          type="checkbox"
                          checked={
                            filteredValidations.length > 0 &&
                            selectedValIds.length === filteredValidations.length
                          }
                          onChange={(e) => handleToggleSelectAll(e.target.checked)}
                          aria-label="Seleccionar todos"
                          className="rounded border-outline text-primary focus:ring-primary"
                        />
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Estudiante
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Profesor / Facultad
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Proyecto y Evidencia
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Horas
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Estado
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Acciones
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline">
                    {filteredValidations.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-6 text-center font-body text-body-sm text-on-surface-secondary"
                        >
                          No hay registros enviados por profesores todavía.
                        </td>
                      </tr>
                    ) : (
                      filteredValidations.map((v) => (
                        <tr key={v.id} className="hover:bg-surface-secondary">
                          <td className="px-4 py-3.5">
                            <input
                              type="checkbox"
                              checked={selectedValIds.includes(v.id)}
                              onChange={(e) =>
                                setSelectedValIds((prev) =>
                                  e.target.checked
                                    ? [...prev, v.id]
                                    : prev.filter((id) => id !== v.id)
                                )
                              }
                              className="rounded border-outline text-primary focus:ring-primary"
                            />
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-body text-body-md text-on-surface">
                              {v.studentName}
                            </p>
                            <p className="font-mono text-mono-md text-on-surface-secondary">
                              {v.cedula}
                            </p>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-body text-body-sm text-on-surface">
                              {v.professorName}
                            </p>
                            <p className="font-body text-label-sm text-on-surface-secondary">
                              {v.faculty}
                            </p>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-body text-body-sm text-on-surface">
                              {v.projectTitle}
                            </p>
                            {v.description && (
                              <p className="font-body text-label-sm text-on-surface-secondary">
                                {v.description}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-1 mt-0.5">
                              {v.evidenceDataUrl ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    triggerDirectDownload(
                                      v.evidenceDataUrl,
                                      v.evidence || 'evidencia.pdf'
                                    )
                                  }
                                  className="inline-flex items-center gap-1 font-mono text-label-sm text-primary underline cursor-pointer"
                                >
                                  <span className="material-symbols-outlined text-[14px]">
                                    download
                                  </span>
                                  <span>{v.evidence || 'evidencia.pdf'}</span>
                                </button>
                              ) : (
                                <span className="font-mono text-label-sm text-primary underline">
                                  {v.evidence || '—'}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 font-label text-label-lg text-on-surface tabular-nums">
                            {v.hours} h
                          </td>
                          <td className="px-4 py-3.5">
                            {v.status === 'Validado' ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-validated-container text-on-validated-container font-label text-label-sm">
                                Validado
                              </span>
                            ) : v.status === 'Rechazado' ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rejected-container text-on-rejected-container font-label text-label-sm">
                                Rechazado
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-pending-container text-on-pending-container font-label text-label-sm">
                                Pendiente
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleValidateOne(v.id)}
                                className="px-2.5 py-1 rounded bg-validated text-on-primary font-label text-label-sm cursor-pointer"
                              >
                                Validar
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectTargetId(v.id);
                                  setRejectReason('');
                                }}
                                className="px-2.5 py-1 rounded bg-rejected text-on-primary font-label text-label-sm cursor-pointer"
                              >
                                Rechazar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteEvidence(v.id)}
                                className="p-1 rounded border border-outline text-rejected hover:bg-rejected-container/30 cursor-pointer"
                                title="Eliminar evidencia permanentemente"
                              >
                                <span className="material-symbols-outlined text-[16px]">delete</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* TAB 3: CATÁLOGO DE FACULTADES */}
          {activeTab === 'facultades' && (
            <section className="flex flex-col gap-6">
              <div
                className={`bg-surface ${cardBorderClass} border-outline rounded-md p-5 shadow-sm flex flex-col gap-4`}
              >
                <div className="flex flex-col gap-3">
                  <div>
                    <h2 className="font-headline text-headline-md text-on-surface">
                      Catálogo Oficial de Facultades (UP)
                    </h2>
                    <p className="font-body text-body-sm text-on-surface-secondary">
                      Agrega facultades o carreras, define sus horas por especialidad y gestiona los
                      niveles académicos disponibles en el CRU de Coclé.
                    </p>
                  </div>

                  <div className="bg-surface-secondary border border-outline rounded-md p-3.5 flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-label text-label-sm text-on-surface">
                        Niveles académicos y horas requeridas
                      </span>
                      <form
                        onSubmit={handleAddDegreeLevel}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <input
                          type="text"
                          required
                          value={newLevelName}
                          onChange={(e) => setNewLevelName(e.target.value)}
                          placeholder="Nuevo nivel académico"
                          className="rounded border border-outline bg-surface px-2.5 py-1 font-body text-body-sm"
                        />
                        <input
                          type="number"
                          min={10}
                          max={500}
                          step={5}
                          required
                          value={newLevelHours}
                          onChange={(e) => setNewLevelHours(Number(e.target.value))}
                          className="w-20 rounded border border-outline bg-surface px-2 py-1 font-mono text-mono-md text-right tabular-nums"
                        />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 px-3 py-1 rounded bg-primary text-on-primary font-label text-label-sm hover:bg-primary-hover cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[15px]">add</span>
                          <span>Añadir nivel</span>
                        </button>
                      </form>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {degreeLevels.length === 0 ? (
                        <span className="font-body text-body-sm text-on-surface-secondary">
                          No hay niveles académicos configurados. Añade uno arriba.
                        </span>
                      ) : (
                        degreeLevels.map((lvl, idx) => (
                          <div
                            key={`${lvl.name}-${idx}`}
                            className="inline-flex items-center gap-2 bg-surface border border-outline rounded-md px-2.5 py-1.5"
                          >
                            <span className="font-label text-label-sm text-on-surface">
                              {lvl.name}:
                            </span>
                            <input
                              type="number"
                              min={10}
                              max={500}
                              step={5}
                              value={lvl.hours}
                              onChange={(e) =>
                                handleUpdateDegreeLevelHours(idx, Number(e.target.value))
                              }
                              aria-label={`Horas para ${lvl.name}`}
                              className="w-16 rounded border border-outline bg-surface-secondary px-1.5 py-0.5 font-mono text-mono-md text-right tabular-nums"
                            />
                            <span className="font-body text-label-sm text-on-surface-secondary">
                              h
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteDegreeLevel(idx)}
                              aria-label={`Eliminar nivel ${lvl.name}`}
                              className="text-rejected hover:opacity-80 cursor-pointer flex items-center"
                            >
                              <span className="material-symbols-outlined text-[16px]">delete</span>
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                <form
                  onSubmit={handleAddFaculty}
                  className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-3 border-t border-outline items-end"
                >
                  <div className="md:col-span-5">
                    <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                      Facultad (nueva o existente)
                    </label>
                    <input
                      type="text"
                      list="facultiesDatalist"
                      required
                      value={newFacName}
                      onChange={(e) => setNewFacName(e.target.value)}
                      placeholder="Ej. Facultad de Ciencias"
                      className="w-full rounded border border-outline px-3 py-2 font-body text-body-sm"
                    />
                    <datalist id="facultiesDatalist">
                      {db.faculties.map((f) => (
                        <option key={f.name} value={f.name} />
                      ))}
                    </datalist>
                  </div>

                  <div className="md:col-span-4">
                    <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                      Carrera(s) en Coclé
                    </label>
                    <input
                      type="text"
                      required
                      value={newFacCareers}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewFacCareers(val);
                        const matched = matchDegreeLevelForCareer(db, val);
                        if (matched) setNewFacHours(matched.hours);
                      }}
                      placeholder="Ej. Lic. Matemática o Técnico en..."
                      className="w-full rounded border border-outline px-3 py-2 font-body text-body-sm"
                    />
                  </div>

                  <div className="md:col-span-1">
                    <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                      Horas
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={500}
                      step={5}
                      required
                      value={newFacHours}
                      onChange={(e) => setNewFacHours(Number(e.target.value))}
                      className="w-full rounded border border-outline px-2.5 py-2 font-mono text-mono-md text-right tabular-nums"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <button
                      type="submit"
                      className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">add_circle</span>
                      <span>Agregar</span>
                    </button>
                  </div>
                </form>
              </div>

              <div
                className={`bg-surface ${cardBorderClass} border-outline rounded-md overflow-x-auto shadow-sm`}
              >
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-secondary border-b border-outline">
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        #
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Facultad
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Carreras en Coclé
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Horas requeridas
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Activa en sede Coclé
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Acciones
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline">
                    {db.faculties.map((f, i) => (
                      <tr key={`${f.name}-${i}`} className="hover:bg-surface-secondary">
                        <td className="px-4 py-3 font-mono text-mono-md text-on-surface-secondary tabular-nums">
                          {i + 1}
                        </td>
                        <td className="px-4 py-3 font-body text-body-md text-on-surface font-medium">
                          {f.name}
                        </td>
                        <td className="px-4 py-3 font-body text-body-sm text-on-surface-secondary">
                          {f.careers}
                        </td>
                        <td className="px-4 py-3">
                          <div className="inline-flex items-center gap-1.5">
                            <input
                              type="number"
                              min={10}
                              max={500}
                              step={5}
                              value={
                                f.requiredHours ||
                                (f.name === 'Odontología' && tecLvl ? tecLvl.hours : licLvl.hours)
                              }
                              onChange={(e) =>
                                handleUpdateFacultyHours(i, Number(e.target.value))
                              }
                              aria-label={`Horas requeridas para ${f.name}`}
                              className="w-20 rounded border border-outline bg-surface px-2.5 py-1 font-mono text-mono-md text-on-surface text-right tabular-nums focus:border-primary focus:ring-1 focus:ring-primary"
                            />
                            <span className="font-body text-body-sm text-on-surface-secondary">
                              h
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => handleToggleFaculty(i)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-label text-label-sm cursor-pointer ${
                              f.active
                                ? 'bg-validated-container text-on-validated-container'
                                : 'bg-surface-secondary text-on-surface-secondary border border-outline'
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${
                                f.active ? 'bg-validated' : 'bg-on-surface-secondary'
                              }`}
                            />
                            <span>{f.active ? 'Sí · Activa' : 'No · Inactiva'}</span>
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditFacultyModal(i)}
                              className="px-2.5 py-1 rounded border border-outline text-primary font-label text-label-sm hover:bg-surface-secondary cursor-pointer"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteFaculty(i)}
                              className="px-2.5 py-1 rounded bg-rejected-container text-on-rejected-container font-label text-label-sm hover:opacity-90 cursor-pointer"
                            >
                              Eliminar
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* TAB 4: USUARIOS REGISTRADOS */}
          {activeTab === 'usuarios' && (
            <section className="flex flex-col gap-6">
              <div
                className={`bg-surface ${cardBorderClass} border-outline rounded-md p-5 shadow-sm flex flex-wrap items-center justify-between gap-4`}
              >
                <div>
                  <h2 className="font-headline text-headline-md text-on-surface">
                    Usuarios Registrados en los Portales
                  </h2>
                  <p className="font-body text-body-sm text-on-surface-secondary">
                    Se actualiza automáticamente según los registros y cambios de perfil realizados
                    en cada portal.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="px-3 py-1.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm tabular-nums">
                    Estudiantes: <strong>{students.length}</strong>
                  </span>
                  <span className="px-3 py-1.5 rounded-full bg-validated-container text-on-validated-container font-label text-label-sm tabular-nums">
                    Profesores:{' '}
                    <strong>{db.users.filter((u) => u.role === 'profesor').length}</strong>
                  </span>
                  <span className="px-3 py-1.5 rounded-full bg-surface-secondary border border-outline text-on-surface font-label text-label-sm tabular-nums">
                    Total: <strong>{db.users.length}</strong>
                  </span>
                </div>
              </div>

              <div
                className={`bg-surface ${cardBorderClass} border-outline rounded-md overflow-x-auto shadow-sm`}
              >
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-secondary border-b border-outline">
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Nombre
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Cédula
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Correo
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Rol
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Facultad
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Índice
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Horas
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline">
                    {filteredUsers.map((u) => {
                      let hoursDisplay = (
                        <span className="font-body text-body-sm text-on-surface-secondary">—</span>
                      );
                      if (u.role === 'estudiante') {
                        const valHours = (db.hourLogs || [])
                          .filter(
                            (h) =>
                              h.status === 'Validado' &&
                              ((u.id && h.studentId === u.id) ||
                                (u.cedula && h.cedula === u.cedula) ||
                                h.studentName === u.name)
                          )
                          .reduce((s, h) => s + (Number(h.hours) || 0), 0);
                        const reqH = getRequiredHoursForStudent(db, u);
                        hoursDisplay = (
                          <span className="font-label text-label-sm text-primary tabular-nums">
                            {valHours} h / {reqH} h
                          </span>
                        );
                      }
                      return (
                        <tr key={u.id} className="hover:bg-surface-secondary">
                          <td className="px-4 py-3 font-body text-body-md text-on-surface">
                            {u.name}
                          </td>
                          <td className="px-4 py-3 font-mono text-mono-md text-on-surface-secondary">
                            {u.cedula || '—'}
                          </td>
                          <td className="px-4 py-3 font-body text-body-sm text-on-surface-secondary">
                            {u.email}
                          </td>
                          <td className="px-4 py-3">
                            <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm uppercase">
                              {u.role}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-body text-body-sm text-on-surface-secondary">
                            {u.faculty || '—'}
                          </td>
                          <td className="px-4 py-3 font-mono text-mono-md text-primary font-semibold tabular-nums">
                            {u.role === 'estudiante' && u.indice ? u.indice : '—'}
                          </td>
                          <td className="px-4 py-3">{hoursDisplay}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* TAB 5: CERTIFICADOS */}
          {activeTab === 'certificados' && (
            <section className="flex flex-col gap-6">
              <div
                className={`bg-surface ${cardBorderClass} border-outline rounded-md p-5 shadow-sm flex flex-wrap items-center justify-between gap-4`}
              >
                <div>
                  <h2 className="font-headline text-title-md text-on-surface">
                    Ejemplo de Informe Final (para estudiantes)
                  </h2>
                  <p className="font-body text-body-sm text-on-surface-secondary">
                    {db.finalReportExample && db.finalReportExample.dataUrl
                      ? `Archivo publicado: ${db.finalReportExample.fileName} (${
                          db.finalReportExample.date || ''
                        }). Visible para todos los estudiantes en Certificado y archivos.`
                      : 'Sube una plantilla o ejemplo en PDF para que los estudiantes sepan cómo redactar su Informe Final.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {db.finalReportExample && db.finalReportExample.dataUrl ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          triggerDirectDownload(
                            db.finalReportExample?.dataUrl,
                            db.finalReportExample?.fileName || 'ejemplo_informe_final.pdf'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-outline text-primary font-label text-label-sm hover:bg-surface-secondary cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">download</span>
                        <span>Descargar</span>
                      </button>
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-sm hover:bg-primary-hover cursor-pointer">
                        <span className="material-symbols-outlined text-[16px]">upload_file</span>
                        <span>Cambiar PDF</span>
                        <input
                          type="file"
                          accept=".pdf,application/pdf,.doc,.docx"
                          className="hidden"
                          onChange={(e) =>
                            handleUploadFinalReportExample(e.target.files?.[0] || null)
                          }
                        />
                      </label>
                      <button
                        type="button"
                        onClick={handleDeleteFinalReportExample}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-rejected-container text-on-rejected-container font-label text-label-sm hover:opacity-90 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">delete</span>
                        <span>Eliminar</span>
                      </button>
                    </>
                  ) : (
                    <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary font-label text-label-sm hover:bg-primary-hover cursor-pointer">
                      <span className="material-symbols-outlined text-[18px]">upload_file</span>
                      <span>Subir ejemplo PDF</span>
                      <input
                        type="file"
                        accept=".pdf,application/pdf,.doc,.docx"
                        className="hidden"
                        onChange={(e) =>
                          handleUploadFinalReportExample(e.target.files?.[0] || null)
                        }
                      />
                    </label>
                  )}
                </div>
              </div>

              <div
                className={`bg-surface ${cardBorderClass} border-outline rounded-md overflow-x-auto shadow-sm`}
              >
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-secondary border-b border-outline">
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Estudiante
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Cédula
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Facultad / Carrera
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Horas validadas
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Informe Final
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Estado
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Acción
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline">
                    {students.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-6 text-center font-body text-body-sm text-on-surface-secondary"
                        >
                          No hay estudiantes registrados todavía.
                        </td>
                      </tr>
                    ) : (
                      students.map((st) => {
                        const valHours = db.hourLogs
                          .filter(
                            (h) =>
                              h.status === 'Validado' &&
                              ((st.id && h.studentId === st.id) ||
                                (st.cedula && h.cedula === st.cedula) ||
                                h.studentName === st.name)
                          )
                          .reduce((s, h) => s + (Number(h.hours) || 0), 0);
                        const reqH = getRequiredHoursForStudent(db, st);
                        const cert = (db.certificates || []).find(
                          (c) =>
                            (st.id && c.studentId === st.id) ||
                            (st.cedula && c.cedula === st.cedula) ||
                            c.studentName === st.name
                        );
                        const report = (db.finalReports || []).find(
                          (r) =>
                            (st.id && r.studentId === st.id) ||
                            (st.cedula && r.cedula === st.cedula) ||
                            r.studentName === st.name
                        );
                        const eligible = valHours >= reqH;
                        const isSent = cert && cert.sent !== false;

                        return (
                          <tr key={st.id} className="hover:bg-surface-secondary">
                            <td className="px-4 py-3.5 font-body text-body-md text-on-surface">
                              {st.name}
                            </td>
                            <td className="px-4 py-3.5 font-mono text-mono-md text-on-surface-secondary">
                              {st.cedula || '—'}
                            </td>
                            <td className="px-4 py-3.5 font-body text-body-sm text-on-surface-secondary">
                              {st.career ? (
                                <>
                                  <p className="text-on-surface">{st.career}</p>
                                  <p className="text-label-sm">{st.faculty || ''}</p>
                                </>
                              ) : (
                                st.faculty || '—'
                              )}
                            </td>
                            <td className="px-4 py-3.5 font-label text-label-lg text-on-surface tabular-nums">
                              <div className="inline-flex items-center gap-1">
                                <span>{valHours} h /</span>
                                <input
                                  type="number"
                                  min={10}
                                  max={500}
                                  step={5}
                                  value={reqH}
                                  onChange={(e) =>
                                    handleUpdateStudentReqHours(st.id, Number(e.target.value))
                                  }
                                  aria-label={`Horas requeridas para ${st.name}`}
                                  className="w-16 rounded border border-outline bg-surface px-1.5 py-0.5 font-mono text-mono-md text-right tabular-nums"
                                />
                                <span className="text-body-sm text-on-surface-secondary">h</span>
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              {report ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    triggerDirectDownload(
                                      report.dataUrl,
                                      report.fileName || 'informe_final.pdf'
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-outline text-primary font-label text-label-sm hover:bg-surface-secondary cursor-pointer"
                                >
                                  <span className="material-symbols-outlined text-[16px]">
                                    description
                                  </span>
                                  <span>Informe Final</span>
                                </button>
                              ) : (
                                <span className="font-body text-label-sm text-on-surface-secondary">
                                  {eligible ? 'Pendiente' : '—'}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              {isSent ? (
                                <span className="px-2.5 py-0.5 rounded-full bg-validated-container text-on-validated-container font-label text-label-sm">
                                  Enviado
                                </span>
                              ) : cert ? (
                                <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm">
                                  PDF cargado
                                </span>
                              ) : eligible && report ? (
                                <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm">
                                  Apto ({reqH} h+)
                                </span>
                              ) : eligible ? (
                                <span className="px-2.5 py-0.5 rounded-full bg-pending-container text-on-pending-container font-label text-label-sm">
                                  Falta Informe Final
                                </span>
                              ) : (
                                <span className="px-2.5 py-0.5 rounded-full bg-pending-container text-on-pending-container font-label text-label-sm">
                                  En progreso
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              {!eligible ? (
                                <p className="font-body text-[11px] text-on-surface-secondary">
                                  Faltan {Math.max(0, reqH - valHours)} h para completar {reqH} h
                                </p>
                              ) : !report ? (
                                <span className="inline-block font-body text-label-sm text-on-pending-container bg-pending-container px-2.5 py-1 rounded">
                                  Esperando Informe Final
                                </span>
                              ) : (
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-sm hover:bg-primary-hover cursor-pointer">
                                      <span className="material-symbols-outlined text-[16px]">
                                        upload_file
                                      </span>
                                      <span>{cert ? 'Cambiar PDF' : 'Subir PDF'}</span>
                                      <input
                                        type="file"
                                        accept=".pdf,application/pdf"
                                        className="hidden"
                                        onChange={(e) =>
                                          handleUploadStudentCert(
                                            st.id,
                                            e.target.files?.[0] || null
                                          )
                                        }
                                      />
                                    </label>
                                    {cert && !isSent && (
                                      <button
                                        type="button"
                                        onClick={() => handleSendStudentCert(st.id)}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-validated text-on-primary font-label text-label-sm hover:opacity-90 cursor-pointer"
                                      >
                                        <span className="material-symbols-outlined text-[16px]">
                                          send
                                        </span>
                                        <span>Enviar</span>
                                      </button>
                                    )}
                                    {cert && isSent && (
                                      <button
                                        type="button"
                                        onClick={() => setCertModalData(cert)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-outline text-primary font-label text-label-sm hover:bg-surface-secondary cursor-pointer"
                                      >
                                        <span className="material-symbols-outlined text-[16px]">
                                          qr_code_2
                                        </span>
                                        <span>Ver folio</span>
                                      </button>
                                    )}
                                  </div>
                                  {cert && (
                                    <p className="font-mono text-[11px] text-on-surface-secondary mt-1">
                                      {cert.fileName} · {cert.folio}
                                      {isSent ? ' · Enviado' : ' · Listo para enviar'}
                                    </p>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* TAB 6: AVISOS Y MENSAJERÍA */}
          {activeTab === 'avisos' && (
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <article
                className={`lg:col-span-5 bg-surface ${cardBorderClass} border-outline rounded-md p-6 shadow-sm flex flex-col gap-4 self-start`}
              >
                <div className="flex items-center gap-2.5 border-b border-outline pb-3">
                  <span className="material-symbols-outlined text-[22px] text-primary">
                    campaign
                  </span>
                  <div>
                    <h2 className="font-headline text-title-md text-on-surface">
                      Enviar aviso o mensaje
                    </h2>
                    <p className="font-body text-body-sm text-on-surface-secondary">
                      Elige si deseas enviarlo a profesores, estudiantes o ambos.
                    </p>
                  </div>
                </div>
                <form onSubmit={handleSendAnnouncement} className="flex flex-col gap-4">
                  <div>
                    <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                      Destinatarios
                    </label>
                    <select
                      value={msgAudience}
                      onChange={(e) =>
                        setMsgAudience(
                          e.target.value as 'ambos' | 'profesores' | 'estudiantes'
                        )
                      }
                      className="w-full rounded border border-outline px-3 py-2 font-body text-body-sm bg-surface"
                    >
                      <option value="ambos">Profesores y Estudiantes (Ambos)</option>
                      <option value="profesores">Solo Profesores</option>
                      <option value="estudiantes">Solo Estudiantes</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                      Asunto del aviso
                    </label>
                    <input
                      type="text"
                      required
                      value={msgTitle}
                      onChange={(e) => setMsgTitle(e.target.value)}
                      placeholder="Ej. Cierre de registro de horas 2026-II"
                      className="w-full rounded border border-outline px-3 py-2 font-body text-body-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                      Mensaje
                    </label>
                    <textarea
                      rows={4}
                      required
                      value={msgBody}
                      onChange={(e) => setMsgBody(e.target.value)}
                      placeholder="Escribe aquí el comunicado oficial para los destinatarios seleccionados..."
                      className="w-full rounded border border-outline px-3 py-2 font-body text-body-sm"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    {msgSentFeedback ? (
                      <span className="font-body text-body-sm text-on-validated-container bg-validated-container px-3 py-1.5 rounded">
                        Aviso enviado correctamente.
                      </span>
                    ) : (
                      <span />
                    )}
                    <button
                      type="submit"
                      className="ml-auto inline-flex items-center gap-2 px-5 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">send</span>
                      <span>Enviar aviso</span>
                    </button>
                  </div>
                </form>
              </article>

              <article
                className={`lg:col-span-7 bg-surface ${cardBorderClass} border-outline rounded-md p-6 shadow-sm flex flex-col gap-4`}
              >
                <div className="flex items-center justify-between gap-2 border-b border-outline pb-3">
                  <h2 className="font-headline text-title-md text-on-surface">
                    Historial de avisos enviados
                  </h2>
                  <span className="font-label text-label-sm text-on-surface-secondary tabular-nums">
                    {(db.announcements || []).length}{' '}
                    {(db.announcements || []).length === 1 ? 'aviso' : 'avisos'}
                  </span>
                </div>
                <div className="flex flex-col gap-3">
                  {(db.announcements || []).length === 0 ? (
                    <p className="font-body text-body-sm text-on-surface-secondary py-6 text-center">
                      No se han enviado avisos todavía. Usa el formulario para enviar un comunicado
                      a profesores, estudiantes o ambos.
                    </p>
                  ) : (
                    (db.announcements || []).map((a) => {
                      const audienceLabels: Record<string, string> = {
                        ambos: 'Profesores y Estudiantes',
                        profesores: 'Solo Profesores',
                        estudiantes: 'Solo Estudiantes',
                      };
                      return (
                        <div
                          key={a.id}
                          className="border border-outline rounded-md p-4 bg-surface-secondary flex flex-col gap-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm">
                              {audienceLabels[a.audience] || 'General'}
                            </span>
                            <div className="flex items-center gap-3">
                              <span className="font-mono text-[11px] text-on-surface-secondary">
                                {a.date || ''}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDeleteAnnouncement(a.id)}
                                className="font-label text-label-sm text-rejected hover:underline cursor-pointer"
                              >
                                Eliminar
                              </button>
                            </div>
                          </div>
                          <h3 className="font-title text-title-sm text-on-surface">{a.title}</h3>
                          <p className="font-body text-body-sm text-on-surface-secondary">
                            {a.body}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>
              </article>
            </section>
          )}

          {/* TAB 7: MI PERFIL ADMINISTRADOR */}
          {activeTab === 'perfil' && (
            <section>
              <article
                className={`bg-surface ${cardBorderClass} border-outline rounded-md p-6 shadow-sm max-w-3xl flex flex-col gap-5`}
              >
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-primary text-on-primary font-headline text-headline-lg flex items-center justify-center shrink-0">
                    {initials}
                  </div>
                  <div>
                    <h2 className="font-headline text-headline-md text-on-surface">
                      {adminUser.name}
                    </h2>
                    <p className="font-body text-body-sm text-on-surface-secondary">
                      {adminUser.email}
                    </p>
                    <p className="font-label text-label-sm text-primary">
                      {adminUser.faculty || 'Administración General'}
                      {adminUser.indice ? ` · ${adminUser.indice}` : ''}
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={handleSaveAdminProfile}
                  className="border-t border-outline pt-4 grid grid-cols-1 md:grid-cols-2 gap-4"
                >
                  <div>
                    <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                      Nombre completo
                    </label>
                    <input
                      type="text"
                      required
                      value={admName}
                      onChange={(e) => setAdmName(e.target.value)}
                      className="w-full rounded border border-outline px-3 py-2 font-body text-body-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                      Cédula
                    </label>
                    <input
                      type="text"
                      required
                      value={admCedula}
                      onChange={(e) => setAdmCedula(e.target.value)}
                      className="w-full rounded border border-outline px-3 py-2 font-mono text-mono-md"
                    />
                  </div>
                  <div>
                    <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                      Correo institucional (@up.ac.pa)
                    </label>
                    <input
                      type="email"
                      required
                      value={admEmail}
                      onChange={(e) => setAdmEmail(e.target.value)}
                      placeholder="usuario@up.ac.pa"
                      className="w-full rounded border border-outline px-3 py-2 font-body text-body-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                      Cargo
                    </label>
                    <input
                      type="text"
                      value={admCargo}
                      onChange={(e) => setAdmCargo(e.target.value)}
                      placeholder="Ej. Coordinadora Sede Coclé"
                      className="w-full rounded border border-outline px-3 py-2 font-mono text-mono-md"
                    />
                  </div>
                  <div>
                    <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                      Contraseña
                    </label>
                    <div className="relative flex items-center">
                      <input
                        type={showAdmPass ? 'text' : 'password'}
                        minLength={6}
                        value={admPassword}
                        onChange={(e) => setAdmPassword(e.target.value)}
                        placeholder="Mínimo 6 caracteres"
                        className="w-full rounded border border-outline px-3 py-2 pr-10 font-mono text-mono-md"
                      />
                      <button
                        type="button"
                        onClick={() => setShowAdmPass((s) => !s)}
                        aria-label="Mostrar u ocultar contraseña"
                        className="absolute right-2.5 text-on-surface-secondary hover:text-primary cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          {showAdmPass ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>
                  </div>
                  <div className="md:col-span-2 flex items-center justify-between gap-3">
                    {profileSaved ? (
                      <span className="font-body text-body-sm text-on-validated-container bg-validated-container px-3 py-1.5 rounded">
                        Perfil actualizado correctamente.
                      </span>
                    ) : (
                      <span />
                    )}
                    <button
                      type="submit"
                      className="ml-auto inline-flex items-center gap-2 px-5 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">save</span>
                      <span>Guardar cambios</span>
                    </button>
                  </div>
                </form>
              </article>
            </section>
          )}
        </main>
      </div>

      {/* Modal rechazo con observación obligatoria */}
      {rejectTargetId !== null && (
        <div className="fixed inset-0 z-50 bg-surface-dark-menu/60 flex items-center justify-center p-4">
          <div className="bg-surface border border-outline rounded-lg max-w-md w-full p-6 shadow-xl flex flex-col gap-4">
            <h3 className="font-headline text-headline-md text-on-surface">
              Rechazar registro de horas
            </h3>
            <p className="font-body text-body-sm text-on-surface-secondary">
              Indica el motivo del rechazo o corrección requerida (obligatorio):
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Ej. Falta firma de recibido de la comunidad en la evidencia PDF..."
              className="w-full rounded border border-outline bg-surface p-3 font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTargetId(null)}
                className="px-4 py-2 rounded border border-outline text-on-surface font-label text-label-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                className="px-4 py-2 rounded bg-rejected text-on-primary font-label text-label-lg cursor-pointer"
              >
                Confirmar rechazo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Editar Facultad */}
      {editingFacultyIdx !== null && (
        <div className="fixed inset-0 z-50 bg-surface-dark-menu/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEditedFaculty}
            className="bg-surface border border-outline rounded-lg max-w-lg w-full p-6 shadow-xl flex flex-col gap-4"
          >
            <h3 className="font-headline text-headline-md text-on-surface">Editar facultad</h3>
            <div>
              <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                Nombre de la facultad
              </label>
              <input
                type="text"
                required
                value={editFacName}
                onChange={(e) => setEditFacName(e.target.value)}
                className="w-full rounded border border-outline px-3 py-2 font-body text-body-sm"
              />
            </div>
            <div>
              <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                Carreras en Coclé (separadas por coma)
              </label>
              <textarea
                rows={3}
                value={editFacCareers}
                onChange={(e) => setEditFacCareers(e.target.value)}
                className="w-full rounded border border-outline px-3 py-2 font-body text-body-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingFacultyIdx(null)}
                className="px-4 py-2 rounded border border-outline font-label text-label-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover cursor-pointer"
              >
                Guardar cambios
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Certificado con Folio y QR */}
      {certModalData && (
        <div className="fixed inset-0 z-50 bg-surface-dark-menu/60 flex items-center justify-center p-4">
          <div className="bg-surface border border-outline rounded-lg max-w-lg w-full p-6 shadow-xl flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-md text-primary">
                Certificado Oficial Emitido
              </h3>
              <button
                type="button"
                onClick={() => setCertModalData(null)}
                aria-label="Cerrar"
                className="text-on-surface-secondary hover:text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <div className="border-2 border-primary rounded-md p-5 bg-surface-secondary flex flex-col gap-3">
              <p className="font-headline text-title-md text-primary text-center">
                UNIVERSIDAD DE PANAMÁ · CRU COCLÉ
              </p>
              <p className="font-body text-body-sm text-center text-on-surface-secondary">
                Certifica que <strong className="text-on-surface">{certModalData.studentName}</strong>{' '}
                (Cédula <span className="font-mono">{certModalData.cedula}</span>) de la Facultad de{' '}
                <span>{certModalData.faculty}</span> ha completado satisfactoriamente{' '}
                <strong>{certModalData.hours}</strong> de Labor Social.
              </p>
              <div className="flex items-center justify-between pt-3 border-t border-outline">
                <div>
                  <p className="font-label text-label-sm text-on-surface-secondary">Folio único:</p>
                  <p className="font-mono text-mono-md text-primary">{certModalData.folio}</p>
                </div>
                <div className="w-16 h-16 bg-surface border border-outline rounded flex items-center justify-center">
                  <span className="material-symbols-outlined text-[40px] text-primary">
                    qr_code_2
                  </span>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCertModalData(null)}
                className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg cursor-pointer"
              >
                Listo
              </button>
            </div>
          </div>
        </div>
      )}

      <ExcelReportModal
        open={excelModalOpen}
        onClose={() => setExcelModalOpen(false)}
        variant="admin"
      />
      <PreferencesModal open={prefsModalOpen} onClose={() => setPrefsModalOpen(false)} />
    </div>
  );
};
