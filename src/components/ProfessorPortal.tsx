import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  getInitials,
  getRequiredHoursForStudent,
  triggerDirectDownload,
} from '../data/initialData';
import { Project } from '../types';
import { ExcelReportModal } from './ExcelReportModal';
import { PreferencesModal } from './PreferencesModal';

type ProfTab = 'dashboard' | 'proyectos' | 'horas' | 'avisos' | 'perfil';

export const ProfessorPortal: React.FC = () => {
  const { db, currentUser, prefs, updateDB, setCurrentUser, logout, showToast } = useApp();

  const [activeTab, setActiveTab] = useState<ProfTab>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(prefs.sidebar === 'collapsed');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [msgMenuOpen, setMsgMenuOpen] = useState(false);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [prefsModalOpen, setPrefsModalOpen] = useState(false);
  const [excelModalOpen, setExcelModalOpen] = useState(false);

  // Project creation modal
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [pTitle, setPTitle] = useState('');
  const [pPlace, setPPlace] = useState('');
  const [pFaculty, setPFaculty] = useState('');
  const [pCareer, setPCareer] = useState('');
  const [pSeats, setPSeats] = useState(10);
  const [pHours, setPHours] = useState(20);

  // Announcement form
  const [msgTitle, setMsgTitle] = useState('');
  const [msgBody, setMsgBody] = useState('');
  const [msgSentFeedback, setMsgSentFeedback] = useState(false);

  // Profile form
  const [profName, setProfName] = useState(currentUser?.name || '');
  const [profCedula, setProfCedula] = useState(currentUser?.cedula || '');
  const [profEmail, setProfEmail] = useState(currentUser?.email || '');
  const [profFaculty, setProfFaculty] = useState(currentUser?.faculty || '');
  const [profBio, setProfBio] = useState(currentUser?.bio || '');
  const [profPassword, setProfPassword] = useState(currentUser?.password || '');
  const [showProfPass, setShowProfPass] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  useEffect(() => {
    setSidebarCollapsed(prefs.sidebar === 'collapsed');
  }, [prefs.sidebar]);

  useEffect(() => {
    if (!currentUser) return;
    setProfName(currentUser.name || '');
    setProfCedula(currentUser.cedula || '');
    setProfEmail(currentUser.email || '');
    setProfFaculty(currentUser.faculty || '');
    setProfBio(currentUser.bio || '');
    setProfPassword(currentUser.password || '');
  }, [currentUser]);

  const user = currentUser!;
  const period = db.academicPeriod || { year: '2026', term: 'II Semestre' };
  const activeFaculties = (db.faculties || []).filter((f) => f.active !== false);

  const myProjects = useMemo(
    () =>
      (db.projects || []).filter((p) => {
        if (user.id && p.professorId !== user.id) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.trim().toLowerCase();
          return `${p.title} ${p.place} ${p.faculty}`.toLowerCase().includes(q);
        }
        return true;
      }),
    [db.projects, user.id, searchQuery]
  );

  const myProjectTitles = useMemo(() => new Set(myProjects.map((p) => p.title)), [myProjects]);

  const myEnrollments = useMemo(
    () =>
      (db.enrollments || []).filter(
        (e) => myProjectTitles.size === 0 || myProjectTitles.has(e.projectTitle)
      ),
    [db.enrollments, myProjectTitles]
  );

  const myLogs = useMemo(
    () =>
      (db.hourLogs || []).filter((h) => !user.name || h.professorName === user.name),
    [db.hourLogs, user.name]
  );

  const profMessages = useMemo(
    () =>
      (db.announcements || []).filter(
        (a) => a.audience === 'profesores' || a.audience === 'ambos'
      ),
    [db.announcements]
  );
  const unreadMsgCount = profMessages.filter((a) => !a.readByProf).length;

  const sentToStudentMsgs = useMemo(
    () => (db.announcements || []).filter((a) => a.audience === 'estudiantes'),
    [db.announcements]
  );

  const allLogsForTable = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (db.hourLogs || [])
      .slice()
      .reverse()
      .filter((l) => {
        if (!q) return true;
        return `${l.studentName} ${l.cedula} ${l.projectTitle} ${l.description || ''}`
          .toLowerCase()
          .includes(q);
      });
  }, [db.hourLogs, searchQuery]);

  const emptyEnrolls = useMemo(
    () =>
      (db.enrollments || []).filter(
        (e) =>
          !(db.hourLogs || []).some(
            (h) => h.studentId === e.studentId && h.projectTitle === e.projectTitle
          )
      ),
    [db.enrollments, db.hourLogs]
  );

  const openNewProjectModal = () => {
    const defaultFac =
      user.faculty && activeFaculties.some((f) => f.name === user.faculty)
        ? user.faculty
        : activeFaculties[0]?.name || '';
    setPTitle('');
    setPPlace('');
    setPFaculty(defaultFac);
    setPCareer('');
    setPSeats(10);
    setPHours(20);
    setProjectModalOpen(true);
  };

  const selectedModalFacCareers = useMemo(() => {
    const fac = db.faculties.find((f) => f.name === pFaculty);
    return fac && fac.careers
      ? fac.careers
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean)
      : [];
  }, [db.faculties, pFaculty]);

  const handleSaveProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pTitle.trim()) return;
    const seats = Math.max(1, Number(pSeats) || 10);
    const newProj: Project = {
      id: Date.now(),
      title: pTitle.trim(),
      professorId: user.id,
      professorName: user.name,
      faculty: pFaculty || user.faculty || 'Sede Coclé',
      targetCareer: pCareer,
      place: pPlace.trim() || 'CRU Coclé',
      mode: 'Presencial',
      schedule: 'Por definir',
      totalSeats: seats,
      available: seats,
      hours: Math.max(1, Number(pHours) || 20),
      status: 'Activo',
    };
    updateDB((prev) => ({
      ...prev,
      projects: [newProj, ...prev.projects],
    }));
    setProjectModalOpen(false);
    showToast(`Proyecto "${newProj.title}" publicado correctamente.`, 'success');
  };

  const handleTogglePause = (id: number) => {
    updateDB((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === id ? { ...p, status: p.status === 'Pausado' ? 'Activo' : 'Pausado' } : p
      ),
    }));
  };

  const handleForwardToAdmin = (logId: number) => {
    const target = db.hourLogs.find((x) => x.id === logId);
    if (!target) return;
    updateDB((prev) => ({
      ...prev,
      hourLogs: prev.hourLogs.map((l) =>
        l.id === logId ? { ...l, status: 'Pendiente', professorName: user.name } : l
      ),
      adminNotifications: [
        {
          id: Date.now() + 1,
          role: 'profesor',
          professorName: user.name || 'Profesor',
          studentName: target.studentName,
          projectTitle: target.projectTitle,
          hours: target.hours,
          date: new Date().toLocaleDateString('es-PA'),
          read: false,
        },
        ...(prev.adminNotifications || []),
      ],
    }));
    showToast(`Evidencia de ${target.studentName} enviada a Administración.`, 'success');
  };

  const handleDeleteEvidence = (logId: number) => {
    if (!window.confirm('¿Deseas eliminar este registro de evidencia?')) return;
    updateDB((prev) => ({
      ...prev,
      hourLogs: (prev.hourLogs || []).filter((l) => l.id !== logId),
    }));
    showToast('Evidencia eliminada correctamente.', 'info');
  };

  const handleSendAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgTitle.trim() || !msgBody.trim()) return;
    updateDB((prev) => ({
      ...prev,
      announcements: [
        {
          id: Date.now(),
          audience: 'estudiantes',
          sender: user.name || 'Profesor',
          senderRole: 'profesor',
          title: msgTitle.trim(),
          body: msgBody.trim(),
          date: new Date().toLocaleDateString('es-PA'),
          readByProf: true,
          readByEst: false,
        },
        ...(prev.announcements || []),
      ],
    }));
    setMsgTitle('');
    setMsgBody('');
    setMsgSentFeedback(true);
    setTimeout(() => setMsgSentFeedback(false), 3000);
    showToast('Aviso enviado a los estudiantes.', 'success');
  };

  const handleMarkMsgsRead = () => {
    updateDB((prev) => ({
      ...prev,
      announcements: (prev.announcements || []).map((a) =>
        a.audience === 'profesores' || a.audience === 'ambos' ? { ...a, readByProf: true } : a
      ),
    }));
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = profEmail.trim().toLowerCase();
    if (!cleanEmail.endsWith('@up.ac.pa')) {
      showToast('El correo institucional debe terminar en @up.ac.pa', 'error');
      return;
    }
    const updated = {
      ...user,
      name: profName.trim(),
      cedula: profCedula.trim(),
      email: cleanEmail,
      faculty: profFaculty || user.faculty,
      bio: profBio.trim(),
      ...(profPassword ? { password: profPassword } : {}),
    };
    updateDB((prev) => {
      const idx = prev.users.findIndex(
        (u) => (user.id && u.id === user.id) || (user.email && u.email === user.email)
      );
      const users = [...prev.users];
      if (idx >= 0) users[idx] = updated;
      else users.push(updated);
      return { ...prev, users };
    });
    setCurrentUser(updated);
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 3500);
    showToast('Perfil actualizado y sincronizado con Administración.', 'success');
  };

  const densityClass =
    prefs.density === 'compact'
      ? 'p-4 gap-4'
      : prefs.density === 'spacious'
        ? 'p-8 gap-8'
        : 'p-6 gap-6';
  const cardBorderClass = prefs.highBorders ? 'border-2' : 'border';

  const titles: Record<ProfTab, string> = {
    dashboard: 'Panel Docente',
    proyectos: 'Mis Proyectos de Labor Social',
    horas: 'Horas y Evidencias de Estudiantes',
    avisos: 'Avisos y Mensajería para Estudiantes',
    perfil: 'Mi Perfil Docente',
  };

  const initials = getInitials(user.name, 'RM');
  const pendingEvidencesCount = allLogsForTable.filter(
    (l) => l.status === 'Enviado a Profesor'
  ).length;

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

          <nav aria-label="Navegación Profesor" className="p-3 flex flex-col gap-1">
            {[
              { id: 'dashboard' as ProfTab, icon: 'dashboard', label: 'Dashboard' },
              { id: 'proyectos' as ProfTab, icon: 'folder_managed', label: 'Mis proyectos' },
              { id: 'horas' as ProfTab, icon: 'fact_check', label: 'Horas y evidencias' },
              { id: 'avisos' as ProfTab, icon: 'campaign', label: 'Avisos a estudiantes' },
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

      {/* Contenido principal */}
      <div className={`flex-1 flex flex-col min-w-0 w-full transition-all duration-200 ${sidebarCollapsed ? 'lg:pl-20' : 'lg:pl-64'}`}>
        {/* Header blanco */}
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
                  placeholder="Buscar estudiante o proyecto..."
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
                Portal Docente <span className="hidden sm:inline">· {user.faculty || 'Sede Coclé'}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={() => {
                setSearchOpen((s) => !s);
                setNotifMenuOpen(false);
                setMsgMenuOpen(false);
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
                setMsgMenuOpen(false);
                setProfileMenuOpen(false);
              }}
              aria-label="Notificaciones"
              className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-full text-on-surface-secondary hover:bg-surface-secondary hover:text-primary flex items-center justify-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">notifications</span>
              {pendingEvidencesCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-pending" />
              )}
            </button>

            {notifMenuOpen && (
              <div className="absolute right-0 sm:right-20 top-14 w-72 sm:w-80 max-w-[calc(100vw-2rem)] rounded-md bg-surface border border-outline shadow-xl py-2 z-50">
                <div className="px-4 py-2.5 border-b border-outline">
                  <span className="font-label text-label-lg text-on-surface">
                    Evidencias por revisar
                  </span>
                </div>
                <div className="divide-y divide-outline max-h-72 overflow-y-auto">
                  {pendingEvidencesCount === 0 ? (
                    <p className="px-4 py-4 font-body text-body-sm text-on-surface-secondary text-center">
                      No hay evidencias pendientes de revisión.
                    </p>
                  ) : (
                    allLogsForTable
                      .filter((l) => l.status === 'Enviado a Profesor')
                      .slice(0, 8)
                      .map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => {
                            setActiveTab('horas');
                            setNotifMenuOpen(false);
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-surface-secondary cursor-pointer"
                        >
                          <p className="font-label text-label-sm text-primary">{l.studentName}</p>
                          <p className="font-body text-body-sm text-on-surface-secondary mt-0.5">
                            Envió {l.hours} h para {l.projectTitle}
                          </p>
                        </button>
                      ))
                  )}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setMsgMenuOpen((m) => !m);
                setNotifMenuOpen(false);
                setProfileMenuOpen(false);
              }}
              aria-label="Mensajes"
              className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-full text-on-surface-secondary hover:bg-surface-secondary hover:text-primary flex items-center justify-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">chat_bubble_outline</span>
              {unreadMsgCount > 0 && (
                <span className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-primary text-on-primary font-label text-[10px] flex items-center justify-center tabular-nums">
                  {unreadMsgCount}
                </span>
              )}
            </button>

            {msgMenuOpen && (
              <div className="absolute right-0 sm:right-10 top-14 w-72 sm:w-80 max-w-[calc(100vw-2rem)] rounded-md bg-surface border border-outline shadow-xl py-2 z-50">
                <div className="px-4 py-2.5 border-b border-outline flex items-center justify-between gap-2">
                  <span className="font-label text-label-lg text-on-surface">
                    Avisos de Administración
                  </span>
                  <button
                    type="button"
                    onClick={handleMarkMsgsRead}
                    className="font-label text-label-sm text-primary hover:underline cursor-pointer"
                  >
                    Marcar leídos
                  </button>
                </div>
                <div className="divide-y divide-outline max-h-80 overflow-y-auto">
                  {profMessages.length === 0 ? (
                    <p className="px-4 py-4 font-body text-body-sm text-on-surface-secondary text-center">
                      No hay avisos nuevos de Administración.
                    </p>
                  ) : (
                    profMessages.slice(0, 15).map((m) => (
                      <div
                        key={m.id}
                        className={`px-4 py-3 ${
                          m.readByProf ? 'bg-surface' : 'bg-primary-container/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-[10px]">
                            {m.audience === 'ambos' ? 'General' : 'Solo Profesores'}
                          </span>
                          <span className="font-mono text-[11px] text-on-surface-secondary">
                            {m.date || ''}
                          </span>
                        </div>
                        <p className="font-label text-label-sm text-on-surface">{m.title}</p>
                        <p className="font-body text-body-sm text-on-surface-secondary mt-0.5">
                          {m.body}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setProfileMenuOpen((p) => !p);
                setMsgMenuOpen(false);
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
                  <p className="font-label text-label-lg text-on-surface-dark-menu">{user.name}</p>
                  <p className="font-body text-body-sm text-outline truncate">{user.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('perfil');
                    setProfileMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-2 text-body-sm hover:bg-primary text-left cursor-pointer"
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
                  className="w-full flex items-center gap-3 px-4 py-2 text-body-sm hover:bg-primary text-left cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">tune</span>
                  <span>Preferencias</span>
                </button>
                <div className="mt-1 pt-1 border-t border-on-surface-secondary/30">
                  <button
                    type="button"
                    onClick={logout}
                    className="w-full flex items-center gap-3 px-4 py-2 text-body-sm text-rejected-container hover:bg-rejected text-left cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">logout</span>
                    <span>Cerrar sesión</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Banner curvo */}
        <div className="bg-primary text-on-primary px-4 sm:px-6 pt-5 pb-6 sm:pb-8 rounded-b-xl w-full">
          <div className="max-w-7xl w-full mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              {activeTab === 'dashboard' && (
                <p className="font-label text-label-sm text-primary-container uppercase tracking-wide truncate">
                  Portal Profesor · CRU Coclé · {period.year} · {period.term}
                </p>
              )}
              <h1 className="font-headline text-headline-lg sm:text-display-lg text-on-primary mt-1">
                {titles[activeTab]}
              </h1>
              <div className="w-16 h-1 bg-surface rounded-full mt-2" />
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setExcelModalOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded bg-primary-hover border border-on-primary/30 text-on-primary font-label text-label-sm sm:text-label-lg hover:bg-surface hover:text-primary transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  table_view
                </span>
                <span>Exportar Excel</span>
              </button>
              <button
                type="button"
                onClick={openNewProjectModal}
                className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded bg-surface text-primary font-label text-label-sm sm:text-label-lg hover:bg-primary-container transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  add_circle
                </span>
                <span>Publicar proyecto</span>
              </button>
            </div>
          </div>
        </div>

        <main className={`flex-1 max-w-7xl w-full mx-auto flex flex-col min-w-0 px-4 sm:px-6 py-5 sm:py-6 gap-6`}>
          {/* TAB 0: DASHBOARD DOCENTE */}
          {activeTab === 'dashboard' && (
            <section className="flex flex-col gap-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <article
                  className={`bg-surface ${cardBorderClass} border-outline rounded-md p-5 shadow-sm flex flex-col gap-2`}
                >
                  <span className="font-body text-body-sm text-on-surface-secondary">
                    Proyectos publicados
                  </span>
                  <p className="font-headline text-headline-lg text-on-surface tabular-nums">
                    {myProjects.length}
                  </p>
                  <span className="font-label text-label-sm text-primary">
                    Activos en Sede Coclé
                  </span>
                </article>
                <article
                  className={`bg-surface ${cardBorderClass} border-outline rounded-md p-5 shadow-sm flex flex-col gap-2`}
                >
                  <span className="font-body text-body-sm text-on-surface-secondary">
                    Estudiantes inscritos
                  </span>
                  <p className="font-headline text-headline-lg text-on-surface tabular-nums">
                    {myEnrollments.length}
                  </p>
                  <span className="font-label text-label-sm text-on-surface-secondary">
                    En tus proyectos
                  </span>
                </article>
                <article
                  className={`bg-surface ${cardBorderClass} border-outline rounded-md p-5 shadow-sm flex flex-col gap-2`}
                >
                  <span className="font-body text-body-sm text-on-surface-secondary">
                    Horas reportadas
                  </span>
                  <p className="font-headline text-headline-lg text-validated tabular-nums">
                    {myLogs.reduce((s, l) => s + (Number(l.hours) || 0), 0)} h
                  </p>
                  <span className="font-label text-label-sm text-on-surface-secondary">
                    Sesiones enviadas
                  </span>
                </article>
                <article
                  className={`bg-surface ${cardBorderClass} border-outline rounded-md p-5 shadow-sm flex flex-col gap-2`}
                >
                  <span className="font-body text-body-sm text-on-surface-secondary">
                    Por aprobar
                  </span>
                  <p className="font-headline text-headline-lg text-on-pending-container dark:text-pending tabular-nums">
                    {myEnrollments.filter((e) => e.status !== 'Aprobada').length}
                  </p>
                  <span className="font-label text-label-sm text-on-surface-secondary">
                    Solicitudes en espera
                  </span>
                </article>
                <article
                  className={`bg-surface ${cardBorderClass} border-outline rounded-md p-5 shadow-sm flex flex-col gap-2`}
                >
                  <span className="font-body text-body-sm text-on-surface-secondary">
                    Cupos disponibles
                  </span>
                  <p className="font-headline text-headline-lg text-primary tabular-nums">
                    {myProjects.reduce((s, p) => s + (p.available || 0), 0)}
                  </p>
                  <span className="font-label text-label-sm text-on-surface-secondary">
                    Plazas abiertas
                  </span>
                </article>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <article
                  className={`bg-surface ${cardBorderClass} border-outline rounded-md p-6 shadow-sm flex flex-col gap-4`}
                >
                  <div>
                    <h2 className="font-headline text-headline-md text-on-surface">
                      Ocupación por proyecto
                    </h2>
                    <div className="w-10 h-1 bg-primary rounded-full mt-1.5" />
                  </div>
                  <div className="flex flex-col gap-3">
                    {myProjects.length === 0 ? (
                      <p className="font-body text-body-sm text-on-surface-secondary">
                        Publica tu primer proyecto para ver aquí el avance de cupos.
                      </p>
                    ) : (
                      myProjects.slice(0, 5).map((p) => {
                        const occupied = Math.max(0, (p.totalSeats || 0) - (p.available || 0));
                        const pct = p.totalSeats ? Math.round((occupied / p.totalSeats) * 100) : 0;
                        return (
                          <div key={p.id}>
                            <div className="flex justify-between text-body-sm mb-1 gap-2">
                              <span className="truncate">{p.title}</span>
                              <span className="font-label tabular-nums shrink-0">
                                {occupied} / {p.totalSeats} cupos
                              </span>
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
                      Sesiones registradas por mes ({period.year})
                    </h2>
                    <div className="w-10 h-1 bg-primary rounded-full mt-1.5" />
                  </div>
                  <div className="flex-1 flex items-end justify-between gap-3 pt-6 pb-2 min-h-[180px]">
                    <div className="flex-1 flex flex-col items-center gap-2">
                      <div className="w-full bg-primary-container rounded-t h-12" />
                      <span className="text-label-sm text-on-surface-secondary">Jul</span>
                    </div>
                    <div className="flex-1 flex flex-col items-center gap-2">
                      <div className="w-full bg-primary-container rounded-t h-20" />
                      <span className="text-label-sm text-on-surface-secondary">Ago</span>
                    </div>
                    <div className="flex-1 flex flex-col items-center gap-2">
                      <div className="w-full bg-primary rounded-t h-28" />
                      <span className="text-label-sm text-on-surface-secondary">Sep</span>
                    </div>
                    <div className="flex-1 flex flex-col items-center gap-2">
                      <div className="w-full bg-primary rounded-t h-32" />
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

          {/* TAB 1: MIS PROYECTOS */}
          {activeTab === 'proyectos' && (
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {myProjects.length === 0 ? (
                <article className="col-span-full bg-surface border border-outline rounded-md p-8 text-center">
                  <p className="font-body text-body-md text-on-surface-secondary">
                    Aún no has publicado proyectos. Haz clic en &ldquo;Publicar proyecto&rdquo; para
                    crear el primero.
                  </p>
                </article>
              ) : (
                myProjects.map((p) => {
                  const badgeClass =
                    p.status === 'Activo'
                      ? 'bg-validated-container text-on-validated-container'
                      : p.status === 'Lleno'
                        ? 'bg-rejected-container text-on-rejected-container'
                        : 'bg-pending-container text-on-pending-container';
                  return (
                    <article
                      key={p.id}
                      className={`bg-surface ${cardBorderClass} border-outline rounded-md p-6 shadow-sm flex flex-col justify-between gap-4`}
                    >
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${badgeClass}`}>
                            {p.status}
                          </span>
                          <span className="font-label text-label-sm text-primary tabular-nums">
                            {p.hours} h otorgadas
                          </span>
                        </div>
                        <h3 className="font-title text-title-md text-on-surface">{p.title}</h3>
                        <p className="font-body text-body-sm text-on-surface-secondary">
                          {p.faculty}
                          {p.targetCareer ? ` · ${p.targetCareer}` : ' · Todas las carreras'}
                        </p>
                        <p className="font-body text-label-sm text-on-surface-secondary">
                          {p.place} · {p.mode || 'Presencial'}
                        </p>
                      </div>
                      <footer className="pt-3 border-t border-outline flex items-center justify-between gap-2">
                        <span className="font-label text-label-sm text-on-surface tabular-nums">
                          Cupos: {p.available} / {p.totalSeats}
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleTogglePause(p.id)}
                            className="px-3 py-1.5 rounded border border-outline text-on-surface font-label text-label-sm hover:bg-surface-secondary cursor-pointer"
                          >
                            {p.status === 'Pausado' ? 'Reanudar' : 'Pausar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveTab('horas')}
                            className="px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-sm hover:bg-primary-hover cursor-pointer"
                          >
                            Ver registro
                          </button>
                        </div>
                      </footer>
                    </article>
                  );
                })
              )}
            </section>
          )}

          {/* TAB 2: HORAS Y EVIDENCIAS */}
          {activeTab === 'horas' && (
            <section className="flex flex-col gap-6">
              <article
                className={`bg-surface ${cardBorderClass} border-outline rounded-md p-6 shadow-sm flex flex-col gap-4`}
              >
                <div>
                  <h2 className="font-headline text-headline-md text-on-surface">
                    Horas y evidencias de estudiantes
                  </h2>
                  <div className="w-10 h-1 bg-primary rounded-full mt-1.5 mb-2" />
                  <p className="font-body text-body-sm text-on-surface-secondary">
                    Revisa las horas y evidencias enviadas por tus estudiantes y envíalas a
                    Administración para su validación.
                  </p>
                </div>

                <div className="border border-outline rounded-md overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-surface-secondary border-b border-outline">
                        <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                          Estudiante
                        </th>
                        <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                          Proyecto y Descripción
                        </th>
                        <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                          Evidencia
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
                      {allLogsForTable.length === 0 && emptyEnrolls.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="px-4 py-6 text-center font-body text-body-sm text-on-surface-secondary"
                          >
                            No hay estudiantes inscritos ni evidencias enviadas todavía.
                          </td>
                        </tr>
                      ) : (
                        <>
                          {allLogsForTable.map((l) => {
                            const st = db.users.find((u) => u.id === l.studentId);
                            const studentLogs = (db.hourLogs || []).filter(
                              (h) => h.studentId === l.studentId
                            );
                            const totalStudentHours = studentLogs.reduce(
                              (sum, h) => sum + (Number(h.hours) || 0),
                              0
                            );
                            const reqH = getRequiredHoursForStudent(
                              db,
                              st || { faculty: l.faculty }
                            );
                            return (
                              <tr key={l.id} className="hover:bg-surface-secondary">
                                <td className="px-4 py-3.5">
                                  <p className="font-body text-body-md text-on-surface">
                                    {l.studentName}
                                  </p>
                                  <p className="font-mono text-mono-md text-on-surface-secondary">
                                    {l.cedula || ''}
                                  </p>
                                </td>
                                <td className="px-4 py-3.5">
                                  <p className="font-body text-body-sm text-on-surface">
                                    {l.projectTitle}
                                  </p>
                                  {l.description && (
                                    <p className="font-body text-label-sm text-on-surface-secondary">
                                      {l.description}
                                    </p>
                                  )}
                                </td>
                                <td className="px-4 py-3.5">
                                  {l.evidenceDataUrl ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        triggerDirectDownload(
                                          l.evidenceDataUrl,
                                          l.evidence || 'evidencia.pdf'
                                        )
                                      }
                                      className="inline-flex items-center gap-1 font-mono text-label-sm text-primary underline cursor-pointer"
                                    >
                                      <span className="material-symbols-outlined text-[15px]">
                                        download
                                      </span>
                                      <span>{l.evidence || 'evidencia.pdf'}</span>
                                    </button>
                                  ) : (
                                    <span className="font-mono text-label-sm text-on-surface-secondary">
                                      {l.evidence || '—'}
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-3.5">
                                  <p className="font-label text-label-lg text-on-surface tabular-nums">
                                    {l.hours} h
                                  </p>
                                  <p className="font-body text-label-sm text-on-surface-secondary tabular-nums">
                                    Acum: {totalStudentHours} / {reqH} h
                                  </p>
                                </td>
                                <td className="px-4 py-3.5">
                                  {l.status === 'Validado' ? (
                                    <span className="px-2.5 py-0.5 rounded-full bg-validated-container text-on-validated-container font-label text-label-sm whitespace-nowrap">
                                      Validado por Admin
                                    </span>
                                  ) : l.status === 'Pendiente' ? (
                                    <span className="px-2.5 py-0.5 rounded-full bg-pending-container text-on-pending-container font-label text-label-sm whitespace-nowrap">
                                      Enviado a Admin
                                    </span>
                                  ) : l.status === 'Rechazado' ? (
                                    <span className="px-2.5 py-0.5 rounded-full bg-rejected-container text-on-rejected-container font-label text-label-sm whitespace-nowrap">
                                      Rechazado
                                    </span>
                                  ) : (
                                    <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm whitespace-nowrap">
                                      Enviado por estudiante
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-3.5">
                                  <div className="flex items-center gap-2">
                                    {l.status === 'Enviado a Profesor' ? (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => handleForwardToAdmin(l.id)}
                                          className="px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-sm hover:bg-primary-hover cursor-pointer"
                                        >
                                          Enviar a Admin
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteEvidence(l.id)}
                                          className="px-2 py-1.5 rounded border border-outline text-rejected hover:bg-rejected-container/30 font-label text-label-sm cursor-pointer"
                                          title="Eliminar evidencia"
                                        >
                                          Borrar
                                        </button>
                                      </>
                                    ) : (
                                      <>
                                        <span className="font-body text-label-sm text-on-surface-secondary">
                                          {l.status === 'Pendiente' ? 'En revisión Admin' : l.status}
                                        </span>
                                        {l.status !== 'Validado' && (
                                          <button
                                            type="button"
                                            onClick={() => handleDeleteEvidence(l.id)}
                                            className="p-1 rounded text-rejected hover:bg-rejected-container/30 cursor-pointer"
                                            title="Eliminar evidencia"
                                          >
                                            <span className="material-symbols-outlined text-[16px]">
                                              delete
                                            </span>
                                          </button>
                                        )}
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                          {emptyEnrolls.map((e) => {
                            const st = db.users.find((u) => u.id === e.studentId);
                            const reqH = getRequiredHoursForStudent(
                              db,
                              st || { faculty: e.faculty }
                            );
                            return (
                              <tr key={e.id} className="hover:bg-surface-secondary">
                                <td className="px-4 py-3.5">
                                  <p className="font-body text-body-md text-on-surface">
                                    {e.studentName}
                                  </p>
                                  <p className="font-mono text-mono-md text-on-surface-secondary">
                                    {e.cedula || ''}
                                  </p>
                                </td>
                                <td className="px-4 py-3.5">
                                  <p className="font-body text-body-sm text-on-surface">
                                    {e.projectTitle}
                                  </p>
                                </td>
                                <td className="px-4 py-3.5">
                                  <span className="font-body text-label-sm text-on-surface-secondary">
                                    Sin envíos
                                  </span>
                                </td>
                                <td className="px-4 py-3.5">
                                  <p className="font-label text-label-lg text-on-surface-secondary tabular-nums">
                                    0 / {reqH} h
                                  </p>
                                </td>
                                <td className="px-4 py-3.5">
                                  <span className="px-2.5 py-0.5 rounded-full bg-surface-secondary border border-outline font-label text-label-sm text-on-surface-secondary">
                                    Inscrito
                                  </span>
                                </td>
                                <td className="px-4 py-3.5">
                                  <span className="font-body text-label-sm text-on-surface-secondary">
                                    Esperando evidencia
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </>
                      )}
                    </tbody>
                  </table>
                </div>
              </article>
            </section>
          )}

          {/* TAB 3: AVISOS A ESTUDIANTES */}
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
                      Enviar aviso a estudiantes
                    </h2>
                    <p className="font-body text-body-sm text-on-surface-secondary">
                      Los mensajes enviados aquí llegarán únicamente a los estudiantes.
                    </p>
                  </div>
                </div>
                <form onSubmit={handleSendAnnouncement} className="flex flex-col gap-4">
                  <div>
                    <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                      Destinatarios
                    </label>
                    <div className="w-full rounded border border-outline bg-surface-secondary px-3 py-2 font-label text-label-sm text-primary flex items-center gap-2">
                      <span className="material-symbols-outlined text-[16px]">school</span>
                      <span>Solo Estudiantes</span>
                    </div>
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
                      placeholder="Ej. Cambio de horario de jornada en Coclé"
                      className="w-full rounded border border-outline bg-surface px-3 py-2 font-body text-body-sm"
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
                      placeholder="Escribe aquí las indicaciones o avisos para tus estudiantes..."
                      className="w-full rounded border border-outline bg-surface px-3 py-2 font-body text-body-sm"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    {msgSentFeedback ? (
                      <span className="font-body text-body-sm text-on-validated-container bg-validated-container px-3 py-1.5 rounded">
                        Aviso enviado a estudiantes.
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
                <div className="flex items-center justify-between border-b border-outline pb-3">
                  <div>
                    <h2 className="font-headline text-title-md text-on-surface">
                      Historial de avisos a estudiantes
                    </h2>
                    <p className="font-body text-body-sm text-on-surface-secondary">
                      Comunicados publicados para los estudiantes del CRU Coclé.
                    </p>
                  </div>
                </div>
                <div className="flex flex-col gap-3">
                  {sentToStudentMsgs.length === 0 ? (
                    <p className="font-body text-body-sm text-on-surface-secondary">
                      No hay avisos enviados a estudiantes todavía.
                    </p>
                  ) : (
                    sentToStudentMsgs.slice(0, 15).map((m) => (
                      <div
                        key={m.id}
                        className="border border-outline rounded-md p-4 bg-surface-secondary/50 flex flex-col gap-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm">
                            {m.sender || 'Docente'} · Solo Estudiantes
                          </span>
                          <span className="font-mono text-label-sm text-on-surface-secondary">
                            {m.date || ''}
                          </span>
                        </div>
                        <p className="font-headline text-title-md text-on-surface">{m.title}</p>
                        <p className="font-body text-body-sm text-on-surface-secondary">{m.body}</p>
                      </div>
                    ))
                  )}
                </div>
              </article>
            </section>
          )}

          {/* TAB 4: PERFIL DOCENTE */}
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
                    <h2 className="font-headline text-headline-md text-on-surface">{user.name}</h2>
                    <p className="font-body text-body-sm text-on-surface-secondary">{user.email}</p>
                    <p className="font-label text-label-sm text-primary">
                      {user.faculty || 'Sede Coclé'}
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={handleSaveProfile}
                  className="border-t border-outline pt-4 grid grid-cols-1 md:grid-cols-2 gap-4"
                >
                  <div>
                    <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                      Nombre completo
                    </label>
                    <input
                      type="text"
                      required
                      value={profName}
                      onChange={(e) => setProfName(e.target.value)}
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
                      value={profCedula}
                      onChange={(e) => setProfCedula(e.target.value)}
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
                      value={profEmail}
                      onChange={(e) => setProfEmail(e.target.value)}
                      placeholder="profesor@up.ac.pa"
                      className="w-full rounded border border-outline px-3 py-2 font-body text-body-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                      Facultad
                    </label>
                    <select
                      value={profFaculty}
                      onChange={(e) => setProfFaculty(e.target.value)}
                      className="w-full rounded border border-outline px-3 py-2 font-body text-body-sm bg-surface"
                    >
                      {activeFaculties.map((f) => (
                        <option key={f.name} value={f.name}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                      Contraseña
                    </label>
                    <div className="relative flex items-center">
                      <input
                        type={showProfPass ? 'text' : 'password'}
                        minLength={6}
                        value={profPassword}
                        onChange={(e) => setProfPassword(e.target.value)}
                        placeholder="Mínimo 6 caracteres"
                        className="w-full rounded border border-outline px-3 py-2 pr-10 font-mono text-mono-md"
                      />
                      <button
                        type="button"
                        onClick={() => setShowProfPass((s) => !s)}
                        aria-label="Mostrar u ocultar contraseña"
                        className="absolute right-2.5 text-on-surface-secondary hover:text-primary cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          {showProfPass ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                      Biografía y líneas de trabajo social
                    </label>
                    <textarea
                      rows={2}
                      value={profBio}
                      onChange={(e) => setProfBio(e.target.value)}
                      className="w-full rounded border border-outline px-3 py-2 font-body text-body-sm"
                    />
                  </div>
                  <div className="md:col-span-2 flex items-center justify-between gap-3">
                    {profileSaved ? (
                      <span className="font-body text-body-sm text-on-validated-container bg-validated-container px-3 py-1.5 rounded">
                        Perfil actualizado y sincronizado con Administración.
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

      {/* Modal crear proyecto */}
      {projectModalOpen && (
        <div className="fixed inset-0 z-50 bg-surface-dark-menu/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProject}
            className="bg-surface border border-outline rounded-lg max-w-lg w-full p-6 shadow-xl flex flex-col gap-4"
          >
            <h3 className="font-headline text-headline-md text-on-surface">
              Publicar nuevo proyecto
            </h3>
            <input
              type="text"
              required
              value={pTitle}
              onChange={(e) => setPTitle(e.target.value)}
              placeholder="Título del proyecto"
              className="w-full rounded border border-outline px-3 py-2 font-body text-body-md"
            />
            <input
              type="text"
              value={pPlace}
              onChange={(e) => setPPlace(e.target.value)}
              placeholder="Comunidad / Lugar"
              className="w-full rounded border border-outline px-3 py-2 font-body text-body-md"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                  Facultad
                </label>
                <select
                  value={pFaculty}
                  onChange={(e) => {
                    setPFaculty(e.target.value);
                    setPCareer('');
                  }}
                  className="w-full rounded border border-outline bg-surface px-3 py-2 font-body text-body-sm"
                >
                  {activeFaculties.map((f) => (
                    <option key={f.name} value={f.name}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                  Carrera dirigida
                </label>
                <select
                  value={pCareer}
                  onChange={(e) => setPCareer(e.target.value)}
                  className="w-full rounded border border-outline bg-surface px-3 py-2 font-body text-body-sm"
                >
                  <option value="">Todas las carreras de la facultad</option>
                  {selectedModalFacCareers.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                  Cupos totales
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={pSeats}
                  onChange={(e) => setPSeats(Number(e.target.value))}
                  className="w-full rounded border border-outline px-3 py-2 font-body text-body-md tabular-nums"
                />
              </div>
              <div>
                <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                  Horas que otorga
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={pHours}
                  onChange={(e) => setPHours(Number(e.target.value))}
                  className="w-full rounded border border-outline px-3 py-2 font-body text-body-md tabular-nums"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setProjectModalOpen(false)}
                className="px-4 py-2 rounded border border-outline font-label text-label-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover cursor-pointer"
              >
                Publicar
              </button>
            </div>
          </form>
        </div>
      )}

      <ExcelReportModal
        open={excelModalOpen}
        onClose={() => setExcelModalOpen(false)}
        variant="profesor"
      />
      <PreferencesModal open={prefsModalOpen} onClose={() => setPrefsModalOpen(false)} />
    </div>
  );
};
