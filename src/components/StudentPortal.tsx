import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  getInitials,
  getRequiredHoursForStudent,
  hasLowAcademicIndex,
  triggerDirectDownload,
} from '../data/initialData';
import { HourLog } from '../types';
import { PreferencesModal } from './PreferencesModal';

type StudentTab = 'dashboard' | 'catalogo' | 'historial' | 'certificado' | 'perfil';

export const StudentPortal: React.FC = () => {
  const { db, currentUser, prefs, updateDB, setCurrentUser, logout, showToast } = useApp();

  const [activeTab, setActiveTab] = useState<StudentTab>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(prefs.sidebar === 'collapsed');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [msgMenuOpen, setMsgMenuOpen] = useState(false);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [prefsModalOpen, setPrefsModalOpen] = useState(false);

  // Catalog filter
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  // Evidence form
  const [evProject, setEvProject] = useState('');
  const [evHours, setEvHours] = useState(4);
  const [evDesc, setEvDesc] = useState('');
  const [evFile, setEvFile] = useState<File | null>(null);
  const [evFileInputKey, setEvFileInputKey] = useState(0);
  const [evSentSuccess, setEvSentSuccess] = useState(false);

  // Edit evidence modal
  const [editingLog, setEditingLog] = useState<HourLog | null>(null);
  const [editHours, setEditHours] = useState(4);
  const [editDesc, setEditDesc] = useState('');
  const [editFile, setEditFile] = useState<File | null>(null);

  // Final report file
  const [finalReportFile, setFinalReportFile] = useState<File | null>(null);
  const [finalReportInputKey, setFinalReportInputKey] = useState(0);

  // Profile form
  const [profName, setProfName] = useState(currentUser?.name || '');
  const [profCedula, setProfCedula] = useState(currentUser?.cedula || '');
  const [profEmail, setProfEmail] = useState(currentUser?.email || '');
  const [profFaculty, setProfFaculty] = useState(currentUser?.faculty || '');
  const [profIndice, setProfIndice] = useState(currentUser?.indice || '');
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
    setProfIndice(currentUser.indice || '');
    setProfPassword(currentUser.password || '');
  }, [currentUser]);

  const user = currentUser!;
  const period = db.academicPeriod || { year: '2026', term: 'II Semestre' };
  const reqHours = getRequiredHoursForStudent(db, user);
  const lowIndice = hasLowAcademicIndex(user);

  const myLogs = useMemo(
    () =>
      (db.hourLogs || []).filter(
        (h) => (user.id && h.studentId === user.id) || (user.name && h.studentName === user.name)
      ),
    [db.hourLogs, user]
  );

  const myEnrolls = useMemo(
    () =>
      (db.enrollments || []).filter(
        (e) =>
          (user.id && e.studentId === user.id) ||
          (user.cedula && e.cedula === user.cedula) ||
          e.studentName === user.name
      ),
    [db.enrollments, user]
  );

  useEffect(() => {
    if (myEnrolls.length > 0 && !myEnrolls.some((e) => e.projectTitle === evProject)) {
      const firstTitle = myEnrolls[0].projectTitle;
      setEvProject(firstTitle);
      const proj = db.projects.find((p) => p.title === firstTitle);
      if (proj && Number(proj.hours)) setEvHours(Number(proj.hours));
    } else if (myEnrolls.length === 0) {
      setEvProject('');
    }
  }, [myEnrolls, db.projects, evProject]);

  const validatedHours = useMemo(
    () =>
      myLogs
        .filter((h) => h.status === 'Validado')
        .reduce((s, h) => s + (Number(h.hours) || 0), 0),
    [myLogs]
  );

  const pendingHours = useMemo(
    () =>
      myLogs
        .filter((h) => h.status === 'Pendiente' || h.status === 'Enviado a Profesor')
        .reduce((s, h) => s + (Number(h.hours) || 0), 0),
    [myLogs]
  );

  const remainingHours = Math.max(0, reqHours - validatedHours);
  const progressPct = Math.min(100, Math.round((validatedHours / Math.max(1, reqHours)) * 100));

  const projectBars = useMemo(() => {
    const map: Record<string, number> = {};
    myLogs.forEach((l) => {
      map[l.projectTitle] = (map[l.projectTitle] || 0) + (Number(l.hours) || 0);
    });
    const entries = Object.entries(map);
    const maxH = Math.max(...entries.map((e) => e[1]), reqHours);
    return { entries, maxH };
  }, [myLogs, reqHours]);

  const studentMessages = useMemo(
    () =>
      (db.announcements || []).filter(
        (a) => a.audience === 'estudiantes' || a.audience === 'ambos'
      ),
    [db.announcements]
  );
  const unreadMsgCount = studentMessages.filter((a) => !a.readByEst).length;

  const studentNotifs = useMemo(() => {
    const items: { id: string; title: string; detail: string; tone: string }[] = [];
    myLogs.slice(-5).reverse().forEach((l) => {
      if (l.status === 'Validado') {
        items.push({
          id: `log-val-${l.id}`,
          title: 'Horas validadas',
          detail: `${l.hours} h aprobadas en ${l.projectTitle}`,
          tone: 'text-validated',
        });
      } else if (l.status === 'Rechazado') {
        items.push({
          id: `log-rej-${l.id}`,
          title: 'Evidencia rechazada',
          detail: `${l.projectTitle}${l.rejectReason ? `: ${l.rejectReason}` : ''}`,
          tone: 'text-rejected',
        });
      }
    });
    return items;
  }, [myLogs]);

  const filteredCatalog = useMemo(() => {
    const myFac = (user.faculty || '').trim().toLowerCase();
    const myCareer = (user.career || '').trim().toLowerCase();
    const q = searchQuery.trim().toLowerCase();
    return (db.projects || []).filter((c) => {
      if (onlyAvailable && c.available <= 0) return false;
      const projFac = (c.faculty || '').trim().toLowerCase();
      if (myFac && myFac !== 'sede coclé' && projFac && projFac !== myFac) return false;
      const projCareer = (c.targetCareer || '').trim().toLowerCase();
      if (projCareer && myCareer && projCareer !== myCareer) return false;
      if (q) {
        const hay = `${c.title} ${c.place} ${c.faculty} ${c.targetCareer || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [db.projects, onlyAvailable, user.faculty, user.career, searchQuery]);

  const myReport = (db.finalReports || []).find(
    (r) =>
      (user.id && r.studentId === user.id) ||
      (user.cedula && r.cedula === user.cedula) ||
      (user.name && r.studentName === user.name)
  );

  const myCert = (db.certificates || []).find(
    (c) =>
      ((user.id && c.studentId === user.id) ||
        (user.cedula && c.cedula === user.cedula) ||
        (user.name && c.studentName === user.name)) &&
      c.sent !== false
  );

  const handleToggleEnroll = (projectId: number) => {
    const project = db.projects.find((p) => p.id === projectId);
    if (!project) return;
    const isEnrolled = db.enrollments.some(
      (e) => e.projectId === projectId && e.studentId === user.id
    );

    if (!isEnrolled && lowIndice) {
      showToast(
        'Tu índice académico es menor a 2.00. No puedes inscribirte hasta alcanzar 2.00 o más.',
        'error'
      );
      return;
    }

    if (!isEnrolled && project.status === 'Pausado') {
      showToast('Este proyecto está pausado temporalmente por el docente.', 'info');
      return;
    }

    updateDB((prev) => {
      const enrollments = [...prev.enrollments];
      const projects = prev.projects.map((p) => ({ ...p }));
      const proj = projects.find((p) => p.id === projectId);
      if (!proj) return prev;

      const idx = enrollments.findIndex(
        (e) => e.projectId === projectId && e.studentId === user.id
      );

      let adminNotifications = [...(prev.adminNotifications || [])];

      if (idx >= 0) {
        enrollments.splice(idx, 1);
        proj.available += 1;
        if (proj.status === 'Lleno' && proj.available > 0) proj.status = 'Activo';
      } else if (proj.available > 0) {
        enrollments.push({
          id: Date.now(),
          projectId: proj.id,
          projectTitle: proj.title,
          studentId: user.id,
          studentName: user.name,
          cedula: user.cedula || 'Sin cédula',
          faculty: user.faculty,
          professorName: proj.professorName,
          status: 'Por aprobar',
        });
        proj.available -= 1;
        if (proj.available === 0) proj.status = 'Lleno';

        const studentKey = String(user.id || user.cedula || user.name);
        if (!adminNotifications.some((n) => n.studentKey === studentKey)) {
          adminNotifications = [
            {
              id: Date.now(),
              studentKey,
              studentName: user.name,
              cedula: user.cedula || 'Sin cédula',
              projectTitle: proj.title,
              date: new Date().toLocaleDateString('es-PA'),
              read: false,
            },
            ...adminNotifications,
          ];
        }
      }

      return { ...prev, projects, enrollments, adminNotifications };
    });

    showToast(
      isEnrolled ? 'Inscripción cancelada.' : `Te has inscrito en "${project.title}".`,
      isEnrolled ? 'info' : 'success'
    );
  };

  const handleSendEvidence = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evProject) {
      showToast('Primero debes inscribirte en un proyecto.', 'error');
      return;
    }
    if (!evFile) {
      showToast('Selecciona un archivo PDF o imagen de evidencia.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = String(ev.target?.result || '');
      const enroll = db.enrollments.find(
        (en) =>
          en.projectTitle === evProject &&
          (!user.id || en.studentId === user.id || en.cedula === user.cedula)
      );
      const proj = db.projects.find((p) => p.title === evProject);

      const newLog: HourLog = {
        id: Date.now(),
        studentId: user.id || enroll?.studentId || Date.now(),
        studentName: user.name,
        cedula: user.cedula || '8-000-000',
        professorName: proj?.professorName || enroll?.professorName || 'Docente asignado',
        faculty: user.faculty || proj?.faculty || 'Facultad de Ciencias Naturales',
        projectTitle: evProject,
        description: evDesc.trim(),
        evidence: evFile.name,
        evidenceDataUrl: dataUrl,
        date: new Date().toLocaleDateString('es-PA'),
        hours: Math.max(1, Number(evHours) || 4),
        status: 'Enviado a Profesor',
      };

      updateDB((prev) => ({
        ...prev,
        hourLogs: [...prev.hourLogs, newLog],
      }));

      setEvDesc('');
      setEvFile(null);
      setEvFileInputKey((k) => k + 1);
      setEvSentSuccess(true);
      setTimeout(() => setEvSentSuccess(false), 3500);
      showToast('Evidencia enviada al profesor para su validación.', 'success');
    };
    reader.readAsDataURL(evFile);
  };

  const openEditEvidence = (log: HourLog) => {
    setEditingLog(log);
    setEditHours(log.hours || 4);
    setEditDesc(log.description || '');
    setEditFile(null);
  };

  const handleSaveEditedEvidence = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLog) return;
    const applyUpdate = (fileName?: string, dataUrl?: string) => {
      updateDB((prev) => ({
        ...prev,
        hourLogs: prev.hourLogs.map((l) => {
          if (l.id !== editingLog.id) return l;
          return {
            ...l,
            hours: Math.max(1, Number(editHours) || 4),
            description: editDesc.trim(),
            ...(fileName && dataUrl ? { evidence: fileName, evidenceDataUrl: dataUrl } : {}),
            status: l.status === 'Rechazado' ? 'Enviado a Profesor' : l.status,
          };
        }),
      }));
      setEditingLog(null);
      showToast('Evidencia actualizada correctamente.', 'success');
    };

    if (editFile) {
      const reader = new FileReader();
      reader.onload = (ev) => applyUpdate(editFile.name, String(ev.target?.result || ''));
      reader.readAsDataURL(editFile);
    } else {
      applyUpdate();
    }
  };

  const handleDeleteEvidence = (logId: number) => {
    if (!window.confirm('¿Deseas eliminar este registro de evidencia de horas?')) return;
    updateDB((prev) => ({
      ...prev,
      hourLogs: (prev.hourLogs || []).filter((h) => h.id !== logId),
    }));
    showToast('Evidencia eliminada correctamente.', 'info');
  };

  const handleSubmitFinalReport = () => {
    if (!finalReportFile) {
      showToast('Selecciona el archivo PDF de tu Informe Final.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = String(ev.target?.result || '');
      updateDB((prev) => {
        const list = [...(prev.finalReports || [])];
        const idx = list.findIndex(
          (r) =>
            (user.id && r.studentId === user.id) ||
            (user.cedula && r.cedula === user.cedula)
        );
        const obj = {
          id: Date.now(),
          studentId: user.id || Date.now(),
          studentName: user.name,
          cedula: user.cedula || '—',
          faculty: user.faculty || 'Sede Coclé',
          fileName: finalReportFile.name,
          dataUrl,
          date: new Date().toLocaleDateString('es-PA'),
        };
        if (idx >= 0) list[idx] = obj;
        else list.push(obj);
        return { ...prev, finalReports: list };
      });
      setFinalReportFile(null);
      setFinalReportInputKey((k) => k + 1);
      showToast('Informe Final enviado a Administración.', 'success');
    };
    reader.readAsDataURL(finalReportFile);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = profEmail.trim().toLowerCase();
    if (!cleanEmail.endsWith('@up.ac.pa')) {
      showToast('El correo institucional debe terminar en @up.ac.pa', 'error');
      return;
    }
    const updatedUser = {
      ...user,
      name: profName.trim(),
      cedula: profCedula.trim(),
      email: cleanEmail,
      faculty: profFaculty || user.faculty,
      indice: profIndice.trim(),
      ...(profPassword ? { password: profPassword } : {}),
    };
    updateDB((prev) => {
      const idx = prev.users.findIndex(
        (u) => (user.id && u.id === user.id) || (user.email && u.email === user.email)
      );
      const users = [...prev.users];
      if (idx >= 0) users[idx] = updatedUser;
      else users.push(updatedUser);
      return { ...prev, users };
    });
    setCurrentUser(updatedUser);
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 3500);
    showToast('Perfil actualizado y sincronizado con Administración.', 'success');
  };

  const handleMarkMsgsRead = () => {
    updateDB((prev) => ({
      ...prev,
      announcements: (prev.announcements || []).map((a) =>
        a.audience === 'estudiantes' || a.audience === 'ambos' ? { ...a, readByEst: true } : a
      ),
    }));
  };

  const densityClass =
    prefs.density === 'compact'
      ? 'p-4 gap-4'
      : prefs.density === 'spacious'
        ? 'p-8 gap-8'
        : 'p-6 gap-6';
  const cardBorderClass = prefs.highBorders ? 'border-2' : 'border';

  const titles: Record<StudentTab, string> = {
    dashboard: 'Panel de Estudiante',
    catalogo: 'Catálogo de Proyectos',
    historial: 'Inscripciones y Horas',
    certificado: 'Certificado y Archivos',
    perfil: 'Mi Perfil',
  };

  const initials = getInitials(user.name, 'VC');
  const activeFaculties = (db.faculties || []).filter((f) => f.active !== false);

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

          <nav aria-label="Navegación Estudiante" className="p-3 flex flex-col gap-1">
            {[
              { id: 'dashboard' as StudentTab, icon: 'dashboard', label: 'Dashboard' },
              { id: 'catalogo' as StudentTab, icon: 'explore', label: 'Catálogo de proyectos' },
              { id: 'historial' as StudentTab, icon: 'history', label: 'Inscripciones y horas' },
              {
                id: 'certificado' as StudentTab,
                icon: 'workspace_premium',
                label: 'Certificado y archivos',
              },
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
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (activeTab !== 'catalogo') setActiveTab('catalogo');
                  }}
                  placeholder="Buscar proyecto..."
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
                Portal Estudiante <span className="hidden sm:inline">· {user.career || user.faculty || 'Sede Coclé'}</span>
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
              {studentNotifs.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-validated" />
              )}
            </button>

            {notifMenuOpen && (
              <div className="absolute right-0 sm:right-20 top-14 w-72 sm:w-80 max-w-[calc(100vw-2rem)] rounded-md bg-surface border border-outline shadow-xl py-2 z-50">
                <div className="px-4 py-2.5 border-b border-outline">
                  <span className="font-label text-label-lg text-on-surface">
                    Actividad reciente
                  </span>
                </div>
                <div className="divide-y divide-outline max-h-72 overflow-y-auto">
                  {studentNotifs.length === 0 ? (
                    <p className="px-4 py-4 font-body text-body-sm text-on-surface-secondary text-center">
                      Sin novedades por ahora.
                    </p>
                  ) : (
                    studentNotifs.map((n) => (
                      <div key={n.id} className="px-4 py-3">
                        <p className={`font-label text-label-sm ${n.tone}`}>{n.title}</p>
                        <p className="font-body text-body-sm text-on-surface-secondary mt-0.5">
                          {n.detail}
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
                  {studentMessages.length === 0 ? (
                    <p className="px-4 py-4 font-body text-body-sm text-on-surface-secondary text-center">
                      No hay avisos nuevos de Administración.
                    </p>
                  ) : (
                    studentMessages.slice(0, 15).map((m) => (
                      <div
                        key={m.id}
                        className={`px-4 py-3 ${
                          m.readByEst ? 'bg-surface' : 'bg-primary-container/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-[10px]">
                            {m.sender
                              ? m.sender
                              : m.audience === 'ambos'
                                ? 'General'
                                : 'Solo Estudiantes'}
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
                  Cédula {user.cedula || 'Pendiente'}
                  {user.faculty ? ` · ${user.faculty}` : ''}
                  {user.indice ? ` · Índice ${user.indice}` : ''} · CRU Coclé · {period.year} ·{' '}
                  {period.term}
                </p>
              )}
              <h1 className="font-headline text-headline-lg sm:text-display-lg text-on-primary mt-1">
                {titles[activeTab]}
              </h1>
              <div className="w-16 h-1 bg-surface rounded-full mt-2" />
            </div>
            {activeTab === 'dashboard' && (
              <div className="bg-primary-hover rounded-md px-3.5 sm:px-4 py-2 sm:py-2.5 flex items-center gap-2 sm:gap-3 shrink-0 self-start sm:self-auto">
                <span className="font-label text-label-sm text-primary-container whitespace-nowrap">
                  Progreso total:
                </span>
                <span className="font-headline text-title-md sm:text-headline-md text-on-primary tabular-nums whitespace-nowrap">
                  {progressPct}% ({validatedHours} h / {reqHours} h)
                </span>
              </div>
            )}
          </div>
        </div>

        <main className={`flex-1 max-w-7xl w-full mx-auto flex flex-col min-w-0 px-4 sm:px-6 py-5 sm:py-6 gap-6`}>
          {/* TAB 0: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <section className="flex flex-col gap-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <article
                  className={`bg-surface ${cardBorderClass} border-outline rounded-md p-5 shadow-sm flex flex-col gap-1`}
                >
                  <span className="font-body text-body-sm text-on-surface-secondary">
                    Horas validadas
                  </span>
                  <p className="font-headline text-headline-lg text-on-validated-container dark:text-validated tabular-nums">
                    {validatedHours} h
                  </p>
                  <span className="font-label text-label-sm text-on-validated-container bg-validated-container px-2 py-0.5 rounded-full self-start">
                    Aprobadas por Admin
                  </span>
                </article>

                <article
                  className={`bg-surface ${cardBorderClass} border-outline rounded-md p-5 shadow-sm flex flex-col gap-1`}
                >
                  <span className="font-body text-body-sm text-on-surface-secondary">
                    Pendientes de validación
                  </span>
                  <p className="font-headline text-headline-lg text-on-pending-container dark:text-pending tabular-nums">
                    {pendingHours} h
                  </p>
                  <span className="font-label text-label-sm text-on-pending-container bg-pending-container px-2 py-0.5 rounded-full self-start">
                    Reportadas por profesor
                  </span>
                </article>

                <article
                  className={`bg-surface ${cardBorderClass} border-outline rounded-md p-5 shadow-sm flex flex-col gap-1`}
                >
                  <span className="font-body text-body-sm text-on-surface-secondary">
                    Horas faltantes
                  </span>
                  <p className="font-headline text-headline-lg text-primary tabular-nums">
                    {remainingHours} h
                  </p>
                  <span className="font-label text-label-sm text-on-surface-secondary tabular-nums">
                    Requisito total: {reqHours} h
                  </span>
                </article>

                <article
                  className={`bg-surface ${cardBorderClass} border-outline rounded-md p-5 shadow-sm flex flex-col justify-between gap-2`}
                >
                  <div className="flex justify-between items-center">
                    <span className="font-body text-body-sm text-on-surface-secondary">
                      Avance del requisito
                    </span>
                    <span className="font-label text-label-lg text-primary tabular-nums">
                      {progressPct}%
                    </span>
                  </div>
                  <div className="w-full h-3 bg-surface-secondary rounded-full overflow-hidden">
                    <div
                      className="h-full bg-validated rounded-full transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <span className="font-body text-label-sm text-on-surface-secondary tabular-nums">
                    Certificado habilitado al llegar a {reqHours} h
                  </span>
                </article>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <article
                  className={`bg-surface ${cardBorderClass} border-outline rounded-md p-6 shadow-sm flex flex-col gap-4`}
                >
                  <div>
                    <h2 className="font-headline text-headline-md text-on-surface">
                      Horas acumuladas por proyecto
                    </h2>
                    <div className="w-10 h-1 bg-primary rounded-full mt-1.5" />
                  </div>
                  <div className="flex flex-col gap-3">
                    {projectBars.entries.length === 0 ? (
                      <p className="font-body text-body-sm text-on-surface-secondary">
                        Inscríbete en un proyecto para ver aquí tus horas acumuladas.
                      </p>
                    ) : (
                      projectBars.entries.map(([title, hrs]) => {
                        const p = Math.min(100, Math.round((hrs / projectBars.maxH) * 100));
                        return (
                          <div key={title}>
                            <div className="flex justify-between text-body-sm mb-1 gap-2">
                              <span className="truncate">{title}</span>
                              <span className="font-label tabular-nums shrink-0">{hrs} h</span>
                            </div>
                            <div className="w-full h-2.5 bg-surface-secondary rounded-full overflow-hidden">
                              <div
                                className="h-full bg-primary rounded-full"
                                style={{ width: `${p}%` }}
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
                      Avance mensual de horas ({period.year})
                    </h2>
                    <div className="w-10 h-1 bg-primary rounded-full mt-1.5" />
                  </div>
                  <div className="flex-1 flex items-end justify-between gap-3 pt-6 pb-2 min-h-[180px]">
                    <div className="flex-1 flex flex-col items-center gap-2">
                      <div className="w-full bg-primary-container rounded-t h-12" />
                      <span className="text-label-sm text-on-surface-secondary">Jul</span>
                    </div>
                    <div className="flex-1 flex flex-col items-center gap-2">
                      <div className="w-full bg-primary-container rounded-t h-16" />
                      <span className="text-label-sm text-on-surface-secondary">Ago</span>
                    </div>
                    <div className="flex-1 flex flex-col items-center gap-2">
                      <div className="w-full bg-primary rounded-t h-24" />
                      <span className="text-label-sm text-on-surface-secondary">Sep</span>
                    </div>
                    <div className="flex-1 flex flex-col items-center gap-2">
                      <div className="w-full bg-primary rounded-t h-36" />
                      <span className="text-label-sm text-on-surface-secondary">Oct</span>
                    </div>
                    <div className="flex-1 flex flex-col items-center gap-2">
                      <div className="w-full bg-validated rounded-t h-32" />
                      <span className="text-label-sm text-on-surface font-semibold">Nov</span>
                    </div>
                  </div>
                </article>
              </div>
            </section>
          )}

          {/* TAB 1: CATÁLOGO DE PROYECTOS */}
          {activeTab === 'catalogo' && (
            <section className="flex flex-col gap-5">
              <div className="bg-surface border border-outline rounded-md p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyAvailable}
                    onChange={(e) => setOnlyAvailable(e.target.checked)}
                    className="rounded border-outline text-primary focus:ring-primary"
                  />
                  <span className="font-body text-body-sm text-on-surface">
                    Solo con cupos disponibles
                  </span>
                </label>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="font-label text-label-sm text-primary hover:underline cursor-pointer"
                  >
                    Limpiar filtro: &ldquo;{searchQuery}&rdquo;
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {lowIndice && (
                  <article className="col-span-full bg-rejected-container border border-rejected rounded-md p-4 flex items-center gap-3">
                    <span className="material-symbols-outlined text-[22px] text-rejected shrink-0">
                      warning
                    </span>
                    <p className="font-body text-body-sm text-on-rejected-container">
                      <strong>Inscripción bloqueada:</strong> Tu índice académico ({user.indice}) es
                      menor a 2.00. No podrás inscribirte ni realizar labor social hasta alcanzar
                      2.00 o más.
                    </p>
                  </article>
                )}

                {filteredCatalog.length === 0 ? (
                  <article className="col-span-full bg-surface border border-outline rounded-md p-8 text-center">
                    <p className="font-body text-body-md text-on-surface-secondary">
                      No hay proyectos disponibles
                      {user.faculty && user.faculty !== 'Sede Coclé' ? (
                        <>
                          {' '}
                          para <strong>{user.faculty}</strong>
                        </>
                      ) : (
                        ''
                      )}{' '}
                      aún. Cuando los profesores de tu facultad publiquen proyectos aparecerán
                      aquí.
                    </p>
                  </article>
                ) : (
                  filteredCatalog.map((c) => {
                    const isEnrolled = db.enrollments.some(
                      (e) => e.projectId === c.id && e.studentId === user.id
                    );
                    return (
                      <article
                        key={c.id}
                        className={`bg-surface ${cardBorderClass} border-outline rounded-md p-6 shadow-sm flex flex-col justify-between gap-4`}
                      >
                        <div className="flex flex-col gap-1.5">
                          <div className="flex justify-between items-center">
                            <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm">
                              {c.mode || 'Presencial'}
                            </span>
                            <span className="font-label text-label-sm text-primary tabular-nums">
                              {c.hours} h
                            </span>
                          </div>
                          <h3 className="font-title text-title-md text-on-surface mt-1">
                            {c.title}
                          </h3>
                          <p className="font-body text-body-sm text-on-surface-secondary">
                            {c.faculty}
                            {c.targetCareer ? ` · ${c.targetCareer}` : ''} · {c.place}
                          </p>
                        </div>
                        <footer className="pt-3 border-t border-outline flex items-center justify-between gap-2">
                          <span
                            className={`font-label text-label-sm tabular-nums ${
                              c.available > 0
                                ? 'text-on-validated-container dark:text-validated'
                                : 'text-on-rejected-container dark:text-rejected'
                            }`}
                          >
                            {c.available} cupos disponibles
                          </span>
                          {isEnrolled ? (
                            <button
                              type="button"
                              onClick={() => handleToggleEnroll(c.id)}
                              className="px-4 py-2 rounded border border-rejected text-on-rejected-container bg-rejected-container font-label text-label-sm hover:opacity-90 cursor-pointer"
                            >
                              Cancelar inscripción
                            </button>
                          ) : lowIndice ? (
                            <button
                              type="button"
                              disabled
                              className="px-4 py-2 rounded bg-surface-secondary border border-outline text-on-surface-secondary font-label text-label-sm cursor-not-allowed"
                            >
                              Índice &lt; 2.00
                            </button>
                          ) : c.available === 0 ? (
                            <button
                              type="button"
                              disabled
                              className="px-4 py-2 rounded bg-surface-secondary border border-outline text-on-surface-secondary font-label text-label-sm cursor-not-allowed"
                            >
                              Sin cupos
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleToggleEnroll(c.id)}
                              className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-sm hover:bg-primary-hover cursor-pointer"
                            >
                              Inscribirme
                            </button>
                          )}
                        </footer>
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          )}

          {/* TAB 2: MIS INSCRIPCIONES E HISTORIAL */}
          {activeTab === 'historial' && (
            <section className="flex flex-col gap-6">
              <article
                className={`bg-surface ${cardBorderClass} border-outline rounded-md p-6 shadow-sm flex flex-col gap-4`}
              >
                <div>
                  <h2 className="font-headline text-headline-md text-on-surface">
                    Enviar evidencia de proyecto al profesor
                  </h2>
                  <div className="w-10 h-1 bg-primary rounded-full mt-1.5 mb-2" />
                  <p className="font-body text-body-sm text-on-surface-secondary">
                    Sube tu comprobante o evidencia en PDF o imagen para que el profesor la valide y
                    la envíe a Administración.
                  </p>
                </div>

                <form
                  onSubmit={handleSendEvidence}
                  className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                >
                  <div className="md:col-span-4">
                    <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                      Proyecto inscrito
                    </label>
                    <select
                      required
                      value={evProject}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEvProject(val);
                        const proj = db.projects.find((p) => p.title === val);
                        if (proj && Number(proj.hours)) setEvHours(Number(proj.hours));
                      }}
                      className="w-full rounded border border-outline bg-surface px-3 py-2 font-body text-body-sm focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      {myEnrolls.length === 0 ? (
                        <option value="">Inscríbete en un proyecto primero</option>
                      ) : (
                        myEnrolls.map((en) => (
                          <option key={en.id} value={en.projectTitle}>
                            {en.projectTitle}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                      Horas
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={evHours}
                      onChange={(e) => setEvHours(Number(e.target.value))}
                      className="w-full rounded border border-outline bg-surface px-3 py-2 font-mono text-mono-md tabular-nums"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                      Descripción breve
                    </label>
                    <input
                      type="text"
                      required
                      value={evDesc}
                      onChange={(e) => setEvDesc(e.target.value)}
                      placeholder="Ej. Jornada de limpieza comunitaria"
                      className="w-full rounded border border-outline bg-surface px-3 py-2 font-body text-body-sm"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                      Archivo (PDF o imagen)
                    </label>
                    <input
                      key={evFileInputKey}
                      type="file"
                      accept=".pdf,image/*"
                      required
                      onChange={(e) => setEvFile(e.target.files?.[0] || null)}
                      className="w-full rounded border border-outline bg-surface px-2.5 py-1.5 font-body text-label-sm file:mr-2 file:py-1 file:px-2 file:rounded file:border-0 file:bg-primary-container file:text-on-primary-container file:font-label file:text-label-sm cursor-pointer"
                    />
                  </div>

                  <div className="md:col-span-12 flex items-center justify-between gap-3 pt-1">
                    {evSentSuccess ? (
                      <p className="font-label text-label-sm text-validated">
                        Evidencia enviada al profesor para su validación.
                      </p>
                    ) : (
                      <span />
                    )}
                    <button
                      type="submit"
                      className="ml-auto inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">send</span>
                      <span>Enviar evidencia al profesor</span>
                    </button>
                  </div>
                </form>
              </article>

              <div
                className={`bg-surface ${cardBorderClass} border-outline rounded-md overflow-x-auto shadow-sm`}
              >
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-secondary border-b border-outline">
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Proyecto
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Profesor
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Evidencia
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-on-surface-secondary uppercase">
                        Fecha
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
                    {myLogs.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-6 text-center font-body text-body-sm text-on-surface-secondary"
                        >
                          Aún no tienes horas registradas en el sistema.
                        </td>
                      </tr>
                    ) : (
                      myLogs.map((l) => (
                        <tr key={l.id}>
                          <td className="px-4 py-3.5 font-body text-body-md text-on-surface">
                            {l.projectTitle}
                            {l.description && (
                              <p className="font-body text-label-sm text-on-surface-secondary">
                                {l.description}
                              </p>
                            )}
                            {l.status === 'Rechazado' && l.rejectReason && (
                              <p className="font-body text-label-sm text-rejected mt-0.5">
                                Motivo: {l.rejectReason}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-body text-body-sm text-on-surface-secondary">
                            {l.professorName}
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
                                {l.evidence || 'evidencia.pdf'}
                              </button>
                            ) : (
                              <span className="font-mono text-label-sm text-on-surface-secondary">
                                {l.evidence || '—'}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-body text-body-sm text-on-surface-secondary tabular-nums">
                            {l.date || '—'}
                          </td>
                          <td className="px-4 py-3.5 font-label text-label-lg text-on-surface tabular-nums">
                            {l.hours} h
                          </td>
                          <td className="px-4 py-3.5">
                            {l.status === 'Validado' ? (
                              <span className="px-2.5 py-0.5 rounded-full bg-validated-container text-on-validated-container font-label text-label-sm whitespace-nowrap">
                                Validado
                              </span>
                            ) : l.status === 'Rechazado' ? (
                              <span className="px-2.5 py-0.5 rounded-full bg-rejected-container text-on-rejected-container font-label text-label-sm whitespace-nowrap">
                                Rechazado
                              </span>
                            ) : l.status === 'Enviado a Profesor' ? (
                              <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm whitespace-nowrap">
                                Enviado a Profesor
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full bg-pending-container text-on-pending-container font-label text-label-sm whitespace-nowrap">
                                En revisión Admin
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            {l.status !== 'Validado' ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditEvidence(l)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-outline text-primary font-label text-label-sm hover:bg-surface-secondary cursor-pointer"
                                >
                                  <span className="material-symbols-outlined text-[15px]">edit</span>
                                  <span>Editar</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteEvidence(l.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-outline text-rejected hover:bg-rejected-container/30 font-label text-label-sm cursor-pointer"
                                  title="Borrar evidencia"
                                >
                                  <span className="material-symbols-outlined text-[15px]">delete</span>
                                  <span>Borrar</span>
                                </button>
                              </div>
                            ) : (
                              <span className="font-body text-label-sm text-on-surface-secondary">
                                —
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* TAB 3: CERTIFICADO */}
          {activeTab === 'certificado' && (
            <section>
              <article
                className={`bg-surface ${cardBorderClass} border-outline rounded-md p-6 shadow-sm max-w-3xl flex flex-col justify-between gap-4`}
              >
                <div>
                  <h2 className="font-headline text-headline-md text-on-surface">
                    Certificado de Labor Social
                  </h2>
                  <div className="w-10 h-1 bg-primary rounded-full mt-1.5 mb-3" />
                  {myCert && myCert.pdfDataUrl ? (
                    <p className="font-body text-body-md text-on-surface-secondary">
                      Estado actual:{' '}
                      <strong className="text-validated">Certificado PDF recibido</strong> (
                      {myCert.fileName || 'certificado.pdf'} · Folio{' '}
                      <span className="font-mono">{myCert.folio}</span>).
                    </p>
                  ) : validatedHours >= reqHours ? (
                    myReport ? (
                      <p className="font-body text-body-md text-on-surface-secondary">
                        Estado actual:{' '}
                        <strong className="text-primary">
                          {reqHours} h completadas e Informe Final enviado
                        </strong>
                        . En espera de que Administración revise tu informe y envíe tu certificado
                        PDF.
                      </p>
                    ) : (
                      <p className="font-body text-body-md text-on-surface-secondary">
                        Estado actual:{' '}
                        <strong className="text-primary">{reqHours} h completadas</strong>. Envía tu
                        Informe Final en PDF para solicitar tu certificado.
                      </p>
                    )
                  ) : (
                    <p className="font-body text-body-md text-on-surface-secondary">
                      Estado actual:{' '}
                      <strong className="text-on-pending-container dark:text-pending">
                        En proceso
                      </strong>{' '}
                      (faltan {remainingHours} h validadas para completar las {reqHours} h).
                    </p>
                  )}
                </div>

                {db.finalReportExample && db.finalReportExample.dataUrl && (
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-md border border-outline bg-primary-container/25">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="material-symbols-outlined text-[24px] text-primary shrink-0">
                        article
                      </span>
                      <div className="min-w-0">
                        <p className="font-label text-label-lg text-on-surface">
                          Ejemplo de Informe Final (Administración)
                        </p>
                        <p className="font-body text-body-sm text-on-surface-secondary truncate">
                          {db.finalReportExample.fileName || 'ejemplo_informe.pdf'} · Publicado{' '}
                          {db.finalReportExample.date || ''}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        triggerDirectDownload(
                          db.finalReportExample?.dataUrl,
                          db.finalReportExample?.fileName || 'ejemplo_informe_final.pdf'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-primary text-on-primary font-label text-label-sm hover:bg-primary-hover cursor-pointer shrink-0"
                    >
                      <span className="material-symbols-outlined text-[16px]">download</span>
                      <span>Descargar ejemplo</span>
                    </button>
                  </div>
                )}

                {!(myCert && myCert.pdfDataUrl) && validatedHours >= reqHours && (
                  <div className="flex flex-col gap-3 p-4 rounded-md border border-outline bg-surface-secondary">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-label-lg text-on-surface">
                        Informe Final (PDF requerido)
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-on-surface-secondary">
                      {myReport
                        ? `Informe enviado: ${myReport.fileName} (${myReport.date}). Puedes seleccionar otro PDF para actualizarlo.`
                        : 'Sube tu Informe Final en PDF para que Administración lo revise y pueda emitir tu certificado.'}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        key={finalReportInputKey}
                        type="file"
                        accept=".pdf,application/pdf"
                        onChange={(e) => setFinalReportFile(e.target.files?.[0] || null)}
                        className="flex-1 min-w-0 rounded border border-outline bg-surface px-2.5 py-1.5 font-body text-label-sm file:mr-2 file:py-1 file:px-2 file:rounded file:border-0 file:bg-primary-container file:text-on-primary-container file:font-label file:text-label-sm cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={handleSubmitFinalReport}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary font-label text-label-sm hover:bg-primary-hover cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">send</span>
                        <span>{myReport ? 'Actualizar PDF' : 'Enviar Informe Final'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {myCert && myCert.pdfDataUrl ? (
                  <button
                    type="button"
                    onClick={() =>
                      triggerDirectDownload(
                        myCert.pdfDataUrl,
                        myCert.fileName || 'certificado_labor_social.pdf'
                      )
                    }
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-validated text-on-primary font-label text-label-lg hover:opacity-90 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">download</span>
                    <span>Descargar PDF</span>
                  </button>
                ) : validatedHours >= reqHours && myReport ? (
                  <button
                    type="button"
                    disabled
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-primary-container text-on-primary-container font-label text-label-lg cursor-not-allowed"
                  >
                    <span className="material-symbols-outlined text-[18px]">hourglass_top</span>
                    <span>Pendiente de envío por Admin</span>
                  </button>
                ) : validatedHours >= reqHours ? (
                  <button
                    type="button"
                    disabled
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-surface-secondary border border-outline text-on-surface-secondary font-label text-label-lg cursor-not-allowed"
                  >
                    <span className="material-symbols-outlined text-[18px]">upload_file</span>
                    <span>Envía tu Informe Final primero</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-surface-secondary border border-outline text-on-surface-secondary font-label text-label-lg cursor-not-allowed"
                  >
                    <span className="material-symbols-outlined text-[18px]">lock</span>
                    <span>Certificado disponible al completar {reqHours} h</span>
                  </button>
                )}
              </article>
            </section>
          )}

          {/* TAB 4: MI PERFIL ESTUDIANTE */}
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
                      {user.indice ? ` · Índice: ${user.indice}` : ''}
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
                      placeholder="estudiante@up.ac.pa"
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
                      Índice académico
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      max={3}
                      value={profIndice}
                      onChange={(e) => setProfIndice(e.target.value)}
                      placeholder="Ej. 2.45"
                      className={`w-full rounded border px-3 py-2 font-mono text-mono-md ${
                        profIndice !== '' && Number(profIndice) < 2.0
                          ? 'border-rejected'
                          : 'border-outline'
                      }`}
                    />
                    {profIndice !== '' && Number(profIndice) < 2.0 && (
                      <p className="font-label text-label-sm text-rejected mt-1">
                        Tu índice académico es menor a 2.00. No podrás inscribirte ni realizar labor
                        social hasta alcanzar 2.00 o más.
                      </p>
                    )}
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

      {/* Modal Editar Evidencia */}
      {editingLog && (
        <div className="fixed inset-0 z-50 bg-surface-dark-menu/60 flex items-center justify-center p-4">
          <div className="bg-surface border border-outline rounded-lg max-w-md w-full p-6 shadow-xl flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-outline pb-3">
              <h3 className="font-headline text-headline-md text-on-surface">
                Editar evidencia enviada
              </h3>
              <button
                type="button"
                onClick={() => setEditingLog(null)}
                aria-label="Cerrar"
                className="text-on-surface-secondary hover:text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <form onSubmit={handleSaveEditedEvidence} className="flex flex-col gap-3">
              <div>
                <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                  Horas
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editHours}
                  onChange={(e) => setEditHours(Number(e.target.value))}
                  className="w-full rounded border border-outline bg-surface px-3 py-2 font-mono text-mono-md tabular-nums"
                />
              </div>
              <div>
                <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                  Descripción breve
                </label>
                <input
                  type="text"
                  required
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full rounded border border-outline bg-surface px-3 py-2 font-body text-body-sm"
                />
              </div>
              <div>
                <label className="block font-label text-label-sm text-on-surface-secondary mb-1">
                  Cambiar archivo (PDF o imagen, opcional)
                </label>
                <p className="font-mono text-[11px] text-on-surface-secondary mb-1">
                  {editingLog.evidence ? `Archivo actual: ${editingLog.evidence}` : 'Sin archivo adjunto'}
                </p>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => setEditFile(e.target.files?.[0] || null)}
                  className="w-full rounded border border-outline bg-surface px-2.5 py-1.5 font-body text-label-sm file:mr-2 file:py-1 file:px-2 file:rounded file:border-0 file:bg-primary-container file:text-on-primary-container file:font-label file:text-label-sm cursor-pointer"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingLog(null)}
                  className="px-4 py-2 rounded border border-outline font-label text-label-lg text-on-surface cursor-pointer"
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
        </div>
      )}

      <PreferencesModal open={prefsModalOpen} onClose={() => setPrefsModalOpen(false)} />
    </div>
  );
};
