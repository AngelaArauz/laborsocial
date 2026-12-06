import { Database, DegreeLevel, Faculty, PortalPreferences, User } from '../types';

export const DB_KEY = 'up_labor_social_db_v3';
export const SESSION_KEY = 'up_labor_social_session_v3';

export const UPDATED_FACULTIES: Faculty[] = [
  {
    name: 'Administración de Empresas y Contabilidad',
    careers:
      'Licenciatura en Administración de Empresas, Administración de Mercadeo, Promoción y Ventas, Administración de Recursos Humanos, Lic. en Contabilidad, Ingeniería en Operaciones y Logística Empresarial',
    active: true,
  },
  {
    name: 'Administración Pública',
    careers:
      'Licenciatura en Administración Pública, Lic. en Administración Pública Aduanera, Lic. en Trabajo Social, Técnico en Gestión Municipal',
    active: true,
  },
  {
    name: 'Bellas Artes',
    careers: 'Licenciatura en Bellas Artes con especialización en Música',
    active: true,
  },
  {
    name: 'Ciencias Agropecuarias',
    careers: 'Licenciatura en Ingeniería Agroforestal',
    active: true,
  },
  {
    name: 'Ciencias de la Educación',
    careers:
      'Licenciatura en Educación Preescolar, Educación Primaria, Lic. en Educación con especialización en Orientación Educativa y Profesional, Profesorado en Educación, Profesorado en Educación Media Diversificada',
    active: true,
  },
  {
    name: 'Ciencias Naturales, Exactas y Tecnología',
    careers:
      'Ciencia y Tecnología de Alimentos, Lic. en Docencia de Matemáticas, Lic. en Matemática, Lic. en Docencia de Química, Lic. en Biología con orientación en Zoología, Lic. en Recursos Naturales y Ambiente, Lic. en Registros Médicos y Estadísticas de Salud',
    active: true,
  },
  {
    name: 'Informática, Electrónica y Comunicación',
    careers:
      'Licenciatura en Ingeniería Informática, Lic. en Gerencia de Comercio Electrónico, Técnico en Seguridad e Informática Forense',
    active: true,
  },
  {
    name: 'Ingeniería',
    careers: 'Licenciatura en Ingeniería de Energías Renovables',
    active: true,
  },
  {
    name: 'Odontología',
    careers: 'Técnico en Asistencia Odontológica',
    active: true,
  },
  {
    name: 'Derecho y Ciencias Políticas',
    careers: 'Lic. en Derecho y Ciencias Políticas',
    active: true,
  },
  {
    name: 'Economía',
    careers: 'Lic. en Finanzas y Banca',
    active: true,
  },
  {
    name: 'Enfermería',
    careers: 'Lic. en Enfermería',
    active: true,
  },
  {
    name: 'Humanidades',
    careers:
      'Lic. en Geografía e Historia, Lic. en Filosofía e Historia, Lic. en Turismo Alternativo, Lic. en Español, Lic. en Inglés, Lic. en Educación Física, Técnico en Comunicación en Inglés como Lengua Extranjera, Lic. en Humanidades con especialidad en Ética de la Inteligencia Artificial',
    active: true,
  },
];

export const DEFAULT_DEGREE_LEVELS: DegreeLevel[] = [
  { name: 'Técnico', hours: 65 },
  { name: 'Licenciatura', hours: 130 },
  { name: 'Ingeniería', hours: 130 },
  { name: 'Profesorado', hours: 130 },
];

export const INITIAL_DB: Database = {
  users: [],
  faculties: UPDATED_FACULTIES,
  degreeLevels: DEFAULT_DEGREE_LEVELS,
  careerHours: {},
  hourRules: { tecnico: 65, licenciatura: 130 },
  projects: [],
  enrollments: [],
  hourLogs: [],
  certificates: [],
  finalReports: [],
  announcements: [],
  adminNotifications: [],
  academicPeriod: { year: '2026', term: 'I Semestre' },
};

export const DEFAULT_PREFS: PortalPreferences = {
  theme: 'light',
  density: 'normal',
  fontSize: 'normal',
  sidebar: 'expanded',
  highBorders: false,
};

export function normalizeText(str?: string): string {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function getDegreeLevels(db: Database): DegreeLevel[] {
  if (Array.isArray(db.degreeLevels)) return db.degreeLevels;
  const rules = db.hourRules || { tecnico: 65, licenciatura: 130 };
  return [
    { name: 'Técnico', hours: Number(rules.tecnico) || 65 },
    { name: 'Licenciatura', hours: Number(rules.licenciatura) || 130 },
    { name: 'Ingeniería', hours: Number(rules.licenciatura) || 130 },
    { name: 'Profesorado', hours: Number(rules.licenciatura) || 130 },
  ];
}

export function matchDegreeLevelForCareer(db: Database, careerText: string): DegreeLevel | null {
  const norm = normalizeText(careerText);
  if (!norm) return null;
  const levels = getDegreeLevels(db);
  for (const lvl of levels) {
    const lvlNorm = normalizeText(lvl.name);
    if (!lvlNorm) continue;
    if (norm.includes(lvlNorm) || (lvlNorm.startsWith('lic') && norm.includes('lic.'))) {
      return lvl;
    }
  }
  return null;
}

export function getRequiredHoursForFaculty(db: Database, facultyName?: string): number {
  const levels = getDegreeLevels(db);
  const licLvl = levels.find((l) => normalizeText(l.name).startsWith('lic')) || levels[0] || { hours: 130 };
  const tecLvl = levels.find((l) => normalizeText(l.name).includes('tecnic'));
  const fac = (db.faculties || []).find((f) => f.name === facultyName);
  if (fac && Number(fac.requiredHours)) return Number(fac.requiredHours);
  if (facultyName === 'Odontología' && tecLvl) return Number(tecLvl.hours) || 65;
  return Number(licLvl.hours) || 130;
}

export function getRequiredHoursForStudent(db: Database, st?: Partial<User> | null): number {
  if (st && Number(st.requiredHours)) return Number(st.requiredHours);
  const career = (st && st.career ? st.career : '').trim();
  if (career) {
    if (db.careerHours && Number(db.careerHours[career])) return Number(db.careerHours[career]);
    const matched = matchDegreeLevelForCareer(db, career);
    if (matched && Number(matched.hours)) return Number(matched.hours);
  }
  return getRequiredHoursForFaculty(db, st ? st.faculty : '');
}

export function getInitials(name?: string, fallback = 'UP'): string {
  return (
    (name || fallback)
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || fallback
  );
}

export function hasLowAcademicIndex(user?: Partial<User> | null): boolean {
  const idxStr = user?.indice;
  if (idxStr === undefined || idxStr === null || String(idxStr).trim() === '') return false;
  const val = Number(idxStr);
  return !Number.isNaN(val) && val < 2.0;
}

export function triggerDirectDownload(dataUrl?: string, fileName = 'archivo.pdf'): void {
  if (!dataUrl) return;
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function loadDBFromStorage(): Database {
  try {
    // Clean all prior versions to ensure no legacy mock evidences or users remain
    localStorage.removeItem('up_labor_social_db_v1');
    localStorage.removeItem('up_labor_social_db_v2');
    localStorage.removeItem('up_labor_social_session');
    localStorage.removeItem('up_labor_social_session_v2');

    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Database;
      if (!parsed.faculties || parsed.faculties.length === 0 || parsed.faculties.some((f) => f.name === 'Arquitectura y Diseño')) {
        parsed.faculties = UPDATED_FACULTIES;
        localStorage.setItem(DB_KEY, JSON.stringify(parsed));
      }
      return parsed;
    }
    localStorage.setItem(DB_KEY, JSON.stringify(INITIAL_DB));
  } catch {
    // ignore storage quota errors
  }
  return INITIAL_DB;
}

export function saveDBToStorage(db: Database): void {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    // ignore storage quota errors
  }
}

export function loadSessionFromStorage(): User | null {
  try {
    localStorage.removeItem('up_labor_social_session');
    localStorage.removeItem('up_labor_social_session_v2');
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) return JSON.parse(raw) as User;
  } catch {
    // ignore
  }
  return null;
}

export function saveSessionToStorage(user: User | null): void {
  try {
    if (user) localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export function loadPrefs(roleKey: string): PortalPreferences {
  try {
    const raw = localStorage.getItem(roleKey);
    if (raw) return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return DEFAULT_PREFS;
}

export function savePrefsToStorage(roleKey: string, prefs: PortalPreferences): void {
  try {
    localStorage.setItem(roleKey, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}
