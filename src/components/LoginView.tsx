import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { User, UserRole } from '../types';

const HERO_IMAGE_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrAklSYWhb4fdyPFwF5jmjtj7KzY_Bjed0Vh-jm0PSDw_XGa_dCpqcSCM922snIt2uGkjmvWTTlYSAgrLBuox8vgrCsSqW_lE0KccpwImquctvqxgz4ptDA_rK_pIGn6zEvEevLZDNTMFXCzy1APtgxiEYCznz6oEGGDLWJS9R8hNMTS-0qeHOhzY9G8PrEBYxF6i3FX8R_whLIwRTZb6GEqv1VcqWuhsD80PG_-P3Z_ALEZPbAOzSRugKntIoho-zUmIdo';

export const LoginView: React.FC = () => {
  const { db, updateDB, setCurrentUser } = useApp();

  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [imgFailed, setImgFailed] = useState(false);

  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loginError, setLoginError] = useState('');
  const [loginSuccess, setLoginSuccess] = useState('');

  // Register state
  const [regName, setRegName] = useState('');
  const [regCedula, setRegCedula] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('estudiante');
  const [regCareer, setRegCareer] = useState('');
  const [regFaculty, setRegFaculty] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regError, setRegError] = useState('');

  // Recovery modal state
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryError, setRecoveryError] = useState('');
  const [recoveryCodeSent, setRecoveryCodeSent] = useState('');
  const [recoveryCodeInput, setRecoveryCodeInput] = useState('');
  const [recoveryNewPass, setRecoveryNewPass] = useState('');

  const activeFaculties = (db.faculties || []).filter((f) => f.active !== false);

  useEffect(() => {
    if (regCareer) {
      const exists = activeFaculties.some((f) =>
        (f.careers || '')
          .split(',')
          .map((c) => c.trim())
          .includes(regCareer)
      );
      if (!exists) setRegCareer('');
    }
    if (regFaculty && !activeFaculties.some((f) => f.name === regFaculty)) {
      setRegFaculty('');
    }
  }, [db.faculties]);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginSuccess('');
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail.endsWith('@up.ac.pa')) {
      setLoginError('Solo se permite el acceso con correo institucional @up.ac.pa.');
      return;
    }

    const found = db.users.find(
      (u) => u.email.toLowerCase() === normalizedEmail && u.password === password
    );

    if (!found) {
      setLoginError('Correo o contraseña incorrectos. Verifica tus credenciales.');
      return;
    }

    if (!found.active) {
      setLoginError('Tu cuenta está desactivada. Contacta al administrador.');
      return;
    }

    setLoginError('');
    setCurrentUser(found);
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedEmail = regEmail.trim().toLowerCase();

    if (!normalizedEmail.endsWith('@up.ac.pa')) {
      setRegError('Todos los usuarios deben ingresar con correo institucional @up.ac.pa.');
      return;
    }

    let career = '';
    let faculty = '';

    if (regRole === 'estudiante') {
      career = regCareer;
      if (!career) {
        setRegError('Selecciona tu carrera para completar el registro.');
        return;
      }
      const matchedFac = activeFaculties.find((f) =>
        (f.careers || '')
          .split(',')
          .map((c) => c.trim())
          .includes(career)
      );
      faculty = matchedFac ? matchedFac.name : '';
    } else {
      faculty = regFaculty;
      if (regRole === 'profesor' && !faculty) {
        setRegError('Selecciona tu facultad para completar el registro.');
        return;
      }
      if (regRole === 'admin' && !faculty) {
        faculty = 'Administración General';
      }
    }

    if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      setRegError('Ya existe una cuenta registrada con ese correo institucional.');
      return;
    }

    const newUser: User = {
      id: Date.now(),
      name: regName.trim(),
      cedula: regCedula.trim(),
      email: normalizedEmail,
      password: regPassword,
      role: regRole,
      career,
      faculty,
      active: true,
    };

    updateDB((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
    }));

    setRegError('');
    setRegName('');
    setRegCedula('');
    setRegEmail('');
    setRegCareer('');
    setRegFaculty('');
    setRegPassword('');
    setRegRole('estudiante');
    setAuthTab('login');
    setEmail(normalizedEmail);
    setPassword('');
    setLoginError('');
    setLoginSuccess('Cuenta creada correctamente. Ya puedes iniciar sesión.');
  };

  const openRecoveryModal = () => {
    setRecoveryEmail('');
    setRecoveryError('');
    setRecoveryCodeSent('');
    setRecoveryCodeInput('');
    setRecoveryNewPass('');
    setRecoveryOpen(true);
  };

  const handleSendRecovery = () => {
    const normalized = recoveryEmail.trim().toLowerCase();
    setRecoveryError('');
    if (!normalized.endsWith('@up.ac.pa')) {
      setRecoveryError('Ingresa un correo institucional válido terminado en @up.ac.pa.');
      return;
    }
    const user = db.users.find((u) => u.email.toLowerCase() === normalized);
    if (!user) {
      setRecoveryError('No existe una cuenta registrada con ese correo institucional.');
      return;
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setRecoveryCodeSent(code);
  };

  const handleConfirmReset = () => {
    setRecoveryError('');
    if (recoveryCodeInput.trim() !== recoveryCodeSent) {
      setRecoveryError('El código de verificación no coincide.');
      return;
    }
    if (!recoveryNewPass || recoveryNewPass.length < 6) {
      setRecoveryError('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    const targetEmail = recoveryEmail.trim().toLowerCase();
    updateDB((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.email.toLowerCase() === targetEmail ? { ...u, password: recoveryNewPass } : u
      ),
    }));
    setRecoveryOpen(false);
    setEmail(targetEmail);
    setLoginSuccess('Contraseña actualizada correctamente. Ya puedes iniciar sesión.');
  };

  return (
    <div className="bg-surface-secondary text-on-surface font-body min-h-screen flex flex-col">
      {/* Banner superior institucional con borde inferior curvo */}
      <header className="bg-primary text-on-primary rounded-b-xl shadow-sm">
        <div className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-surface text-primary flex items-center justify-center font-headline font-bold text-title-md shrink-0">
              <span>UP</span>
            </div>
            <div>
              <p className="font-headline text-title-md text-on-primary">Universidad de Panamá</p>
              <p className="font-body text-body-sm text-primary-container">
                Centro Regional Universitario de Coclé · Labor Social
              </p>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2 bg-primary-hover px-3.5 py-1.5 rounded-full">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              verified_user
            </span>
            <span className="font-label text-label-sm text-on-primary whitespace-nowrap">
              Plataforma Oficial CRU Coclé
            </span>
          </div>
        </div>
      </header>

      {/* Contenido principal centrado */}
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Columna izquierda: Contexto institucional */}
          <section className="lg:col-span-5 bg-primary text-on-primary rounded-lg p-8 flex flex-col justify-between gap-6 shadow-sm">
            <div className="flex flex-col gap-4">
              <span className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-primary-hover font-label text-label-sm text-on-primary">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  school
                </span>
                <span>UP Virtual · Sede Coclé</span>
              </span>
              <h1 className="font-headline text-headline-lg text-on-primary text-balance">
                Gestión de Labor Social Universitaria
              </h1>
              <div className="w-14 h-1 bg-surface rounded-full" />
              <p className="font-body text-body-md text-primary-container text-pretty">
                Administra inscripciones a proyectos comunitarios, registra tus horas de labor social y descarga tu certificado oficial con código QR verificable.
              </p>
            </div>

            {/* Fotografía de grupo de estudiantes */}
            <div className="rounded-md overflow-hidden border border-primary-hover shadow-sm bg-primary-hover">
              {!imgFailed ? (
                <img
                  src={HERO_IMAGE_URL}
                  alt="Grupo de estudiantes universitarios colaborando en labor social"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-48 object-cover"
                />
              ) : (
                <div className="w-full h-48 flex flex-col items-center justify-center gap-2 p-4 text-center bg-gradient-to-br from-primary-hover to-primary">
                  <span className="material-symbols-outlined text-[40px] text-primary-container">
                    groups
                  </span>
                  <p className="font-label text-label-sm text-primary-container">
                    Estudiantes en acción comunitaria · CRU Coclé
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Columna derecha: Tarjeta de formulario de Login y Registro */}
          <section className="lg:col-span-7 bg-surface border border-outline rounded-lg p-8 shadow-sm flex flex-col justify-center">
            {/* Selector de pestaña Acceso / Registro */}
            <div className="flex items-center gap-2 p-1 rounded-md bg-surface-secondary border border-outline mb-6 self-start">
              <button
                type="button"
                onClick={() => setAuthTab('login')}
                className={`px-4 py-2 rounded font-label text-label-lg transition-colors cursor-pointer whitespace-nowrap ${
                  authTab === 'login'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-secondary hover:text-on-surface'
                }`}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('register')}
                className={`px-4 py-2 rounded font-label text-label-lg transition-colors cursor-pointer whitespace-nowrap ${
                  authTab === 'register'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-secondary hover:text-on-surface'
                }`}
              >
                Registrarse
              </button>
            </div>

            {authTab === 'login' ? (
              <div>
                <div className="mb-6">
                  <h2 className="font-headline text-headline-lg text-on-surface mb-2">
                    Iniciar sesión
                  </h2>
                  <div className="w-12 h-1 bg-primary rounded-full mb-3" />
                  <p className="font-body text-body-md text-on-surface-secondary">
                    Ingresa con tu correo institucional de la Universidad de Panamá.
                  </p>
                </div>

                <form onSubmit={handleLoginSubmit} className="flex flex-col gap-5">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-on-surface">
                      Correo institucional
                    </span>
                    <div className="relative flex items-center">
                      <span
                        className="material-symbols-outlined text-[18px] text-on-surface-secondary absolute left-3.5 pointer-events-none"
                        aria-hidden="true"
                      >
                        mail
                      </span>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="usuario@up.ac.pa"
                        className="w-full rounded border border-outline bg-surface pl-10 pr-3.5 py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-secondary focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                      />
                    </div>
                    <span className="font-body text-body-sm text-on-surface-secondary">
                      Usa tu correo institucional (@up.ac.pa) para Administrador, Profesor o Estudiante.
                    </span>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-on-surface">Contraseña</span>
                    <div className="relative flex items-center">
                      <span
                        className="material-symbols-outlined text-[18px] text-on-surface-secondary absolute left-3.5 pointer-events-none"
                        aria-hidden="true"
                      >
                        lock
                      </span>
                      <input
                        type={showPass ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Ingresa tu contraseña"
                        className="w-full rounded border border-outline bg-surface pl-10 pr-11 py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-secondary focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((p) => !p)}
                        aria-label="Mostrar u ocultar contraseña"
                        className="absolute right-3 text-on-surface-secondary hover:text-primary cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[20px]">
                          {showPass ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>
                  </label>

                  {loginError && (
                    <div className="rounded bg-rejected-container text-on-rejected-container px-4 py-3 flex items-center gap-2 font-body text-body-sm">
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        error
                      </span>
                      <span>{loginError}</span>
                    </div>
                  )}

                  {loginSuccess && (
                    <div className="rounded bg-validated-container text-on-validated-container px-4 py-3 flex items-center gap-2 font-body text-body-sm">
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        check_circle
                      </span>
                      <span>{loginSuccess}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-4">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="rounded border-outline text-primary focus:ring-primary"
                      />
                      <span className="font-body text-body-sm text-on-surface-secondary">
                        Recordar sesión
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={openRecoveryModal}
                      className="font-label text-label-sm text-primary hover:text-primary-hover underline cursor-pointer"
                    >
                      ¿Olvidaste tu contraseña?
                    </button>
                  </div>

                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      login
                    </span>
                    <span>Acceder al portal</span>
                  </button>
                </form>
              </div>
            ) : (
              <div>
                <div className="mb-5">
                  <h2 className="font-headline text-headline-lg text-on-surface mb-2">
                    Crear cuenta institucional
                  </h2>
                  <div className="w-12 h-1 bg-primary rounded-full mb-3" />
                  <p className="font-body text-body-md text-on-surface-secondary">
                    Registra tus datos para ingresar al sistema de Labor Social – Sede Coclé.
                  </p>
                </div>

                <form onSubmit={handleRegisterSubmit} className="flex flex-col gap-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="flex flex-col gap-1.5">
                      <span className="font-label text-label-lg text-on-surface">
                        Nombre completo
                      </span>
                      <input
                        type="text"
                        required
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder="Ej. Valeria Castillo"
                        className="w-full rounded border border-outline bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-secondary focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                      />
                    </label>

                    <label className="flex flex-col gap-1.5">
                      <span className="font-label text-label-lg text-on-surface">
                        Número de cédula
                      </span>
                      <input
                        type="text"
                        required
                        value={regCedula}
                        onChange={(e) => setRegCedula(e.target.value)}
                        placeholder="Ej. 2-748-1102"
                        className="w-full rounded border border-outline bg-surface px-3.5 py-2.5 font-mono text-mono-md text-on-surface placeholder:text-on-surface-secondary focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                      />
                    </label>
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-on-surface">
                      Correo institucional
                    </span>
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="nombre.apellido@up.ac.pa"
                      className="w-full rounded border border-outline bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-secondary focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                    />
                    <span className="font-body text-body-sm text-on-surface-secondary">
                      Todos los usuarios (estudiantes, profesores y administradores) deben usar correo @up.ac.pa
                    </span>
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="flex flex-col gap-1.5">
                      <span className="font-label text-label-lg text-on-surface">Rol</span>
                      <select
                        value={regRole}
                        onChange={(e) => setRegRole(e.target.value as UserRole)}
                        className="w-full rounded border border-outline bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                      >
                        <option value="estudiante">Estudiante</option>
                        <option value="profesor">Profesor</option>
                        <option value="admin">Administrador</option>
                      </select>
                    </label>

                    {regRole === 'estudiante' ? (
                      <label className="flex flex-col gap-1.5">
                        <span className="font-label text-label-lg text-on-surface">Carrera</span>
                        <select
                          value={regCareer}
                          onChange={(e) => setRegCareer(e.target.value)}
                          className="w-full rounded border border-outline bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                        >
                          <option value="">Selecciona una carrera</option>
                          {activeFaculties.map((f) => {
                            const careers = (f.careers || '')
                              .split(',')
                              .map((c) => c.trim())
                              .filter(Boolean);
                            if (careers.length === 0) return null;
                            return (
                              <optgroup key={f.name} label={f.name}>
                                {careers.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </optgroup>
                            );
                          })}
                        </select>
                      </label>
                    ) : (
                      <label className="flex flex-col gap-1.5">
                        <span className="font-label text-label-lg text-on-surface">Facultad</span>
                        <select
                          value={regFaculty}
                          onChange={(e) => setRegFaculty(e.target.value)}
                          className="w-full rounded border border-outline bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                        >
                          <option value="">Selecciona una facultad</option>
                          {activeFaculties.map((f) => (
                            <option key={f.name} value={f.name}>
                              {f.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-on-surface">Contraseña</span>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="w-full rounded border border-outline bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-secondary focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                    />
                  </label>

                  {regError && (
                    <div className="rounded bg-rejected-container text-on-rejected-container px-4 py-3 flex items-center gap-2 font-body text-body-sm">
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        error
                      </span>
                      <span>{regError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      person_add
                    </span>
                    <span>Registrarme en la plataforma</span>
                  </button>
                </form>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Modal recuperación de contraseña */}
      {recoveryOpen && (
        <div className="fixed inset-0 z-50 bg-surface-dark-menu/60 flex items-center justify-center p-4">
          <div className="bg-surface border border-outline rounded-lg max-w-md w-full p-6 shadow-xl flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-md text-on-surface">
                Recuperar contraseña
              </h3>
              <button
                type="button"
                onClick={() => setRecoveryOpen(false)}
                aria-label="Cerrar"
                className="text-on-surface-secondary hover:text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            <p className="font-body text-body-sm text-on-surface-secondary">
              Ingresa tu correo institucional (@up.ac.pa) para restablecer tu contraseña.
            </p>
            <input
              type="email"
              value={recoveryEmail}
              onChange={(e) => setRecoveryEmail(e.target.value)}
              placeholder="nombre@up.ac.pa"
              className="w-full rounded border border-outline bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
            {recoveryError && (
              <div className="rounded bg-rejected-container text-on-rejected-container px-3.5 py-2.5 font-body text-body-sm">
                {recoveryError}
              </div>
            )}
            {recoveryCodeSent && (
              <>
                <div className="rounded bg-validated-container text-on-validated-container px-3.5 py-2.5 font-body text-body-sm">
                  Código de verificación para <strong>{recoveryEmail.trim().toLowerCase()}</strong>:{' '}
                  <strong className="font-mono">{recoveryCodeSent}</strong>.
                </div>
                <div className="flex flex-col gap-3 pt-2 border-t border-outline">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-secondary">
                      Código de verificación
                    </span>
                    <input
                      type="text"
                      value={recoveryCodeInput}
                      onChange={(e) => setRecoveryCodeInput(e.target.value)}
                      placeholder="Ej. 482910"
                      className="w-full rounded border border-outline bg-surface px-3.5 py-2 font-mono text-mono-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-secondary">
                      Nueva contraseña (mínimo 6 caracteres)
                    </span>
                    <input
                      type="password"
                      minLength={6}
                      value={recoveryNewPass}
                      onChange={(e) => setRecoveryNewPass(e.target.value)}
                      placeholder="Nueva contraseña"
                      className="w-full rounded border border-outline bg-surface px-3.5 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                    />
                  </label>
                </div>
              </>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRecoveryOpen(false)}
                className="px-4 py-2 rounded border border-outline text-on-surface font-label text-label-lg hover:bg-surface-secondary cursor-pointer"
              >
                Cancelar
              </button>
              {!recoveryCodeSent ? (
                <button
                  type="button"
                  onClick={handleSendRecovery}
                  className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover cursor-pointer"
                >
                  Enviar código
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="px-4 py-2 rounded bg-validated text-on-primary font-label text-label-lg hover:opacity-90 cursor-pointer"
                >
                  Guardar nueva contraseña
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
