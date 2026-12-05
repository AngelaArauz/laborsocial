export type UserRole = 'admin' | 'profesor' | 'estudiante';

export interface User {
  id: number;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  faculty: string;
  career?: string;
  cedula: string;
  indice?: string;
  bio?: string;
  requiredHours?: number;
  active: boolean;
}

export interface Faculty {
  name: string;
  careers: string;
  requiredHours?: number;
  active: boolean;
}

export interface DegreeLevel {
  name: string;
  hours: number;
}

export interface Project {
  id: number;
  title: string;
  professorId: number;
  professorName: string;
  faculty: string;
  targetCareer: string;
  place: string;
  mode: string;
  schedule: string;
  totalSeats: number;
  available: number;
  hours: number;
  status: 'Activo' | 'Lleno' | 'Pausado';
}

export interface Enrollment {
  id: number;
  projectId: number;
  projectTitle: string;
  studentId: number;
  studentName: string;
  cedula: string;
  faculty: string;
  professorName?: string;
  status: 'Por aprobar' | 'Aprobada';
}

export type HourLogStatus = 'Enviado a Profesor' | 'Pendiente' | 'Validado' | 'Rechazado';

export interface HourLog {
  id: number;
  studentId: number;
  studentName: string;
  cedula: string;
  professorName: string;
  faculty: string;
  projectTitle: string;
  description?: string;
  evidence?: string;
  evidenceDataUrl?: string;
  date: string;
  hours: number;
  status: HourLogStatus;
  rejectReason?: string;
}

export interface Certificate {
  id: number;
  studentId: number;
  studentName: string;
  cedula: string;
  faculty: string;
  hours: string;
  folio: string;
  fileName: string;
  pdfDataUrl?: string;
  sent: boolean;
  sentDate: string;
}

export interface FinalReport {
  id: number;
  studentId: number;
  studentName: string;
  cedula: string;
  faculty: string;
  fileName: string;
  dataUrl: string;
  date: string;
}

export interface FinalReportExample {
  fileName: string;
  dataUrl: string;
  date: string;
}

export interface Announcement {
  id: number;
  audience: 'ambos' | 'profesores' | 'estudiantes';
  title: string;
  body: string;
  sender: string;
  senderRole?: UserRole;
  date: string;
  readByProf?: boolean;
  readByEst?: boolean;
}

export interface AdminNotification {
  id: number;
  role?: UserRole;
  studentKey?: string;
  professorName?: string;
  studentName: string;
  cedula?: string;
  projectTitle: string;
  hours?: number;
  date: string;
  read: boolean;
}

export interface AcademicPeriod {
  year: string;
  term: string;
}

export interface Database {
  users: User[];
  faculties: Faculty[];
  degreeLevels?: DegreeLevel[];
  careerHours?: Record<string, number>;
  hourRules?: { tecnico: number; licenciatura: number };
  projects: Project[];
  enrollments: Enrollment[];
  hourLogs: HourLog[];
  certificates: Certificate[];
  finalReports?: FinalReport[];
  finalReportExample?: FinalReportExample;
  announcements?: Announcement[];
  adminNotifications?: AdminNotification[];
  academicPeriod?: AcademicPeriod;
}

export interface PortalPreferences {
  theme: 'light' | 'dark';
  density: 'normal' | 'spacious' | 'compact';
  fontSize: 'normal' | 'large';
  sidebar: 'expanded' | 'collapsed';
  highBorders: boolean;
}

export interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}
