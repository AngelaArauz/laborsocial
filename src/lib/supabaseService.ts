import { INITIAL_DB, UPDATED_FACULTIES } from '../data/initialData';
import { Database } from '../types';
import { supabase } from './supabase';

export async function fetchDatabaseFromSupabase(): Promise<Database | null> {
  try {
    const [
      usersRes,
      facultiesRes,
      projectsRes,
      enrollmentsRes,
      hourLogsRes,
      certificatesRes,
      finalReportsRes,
      announcementsRes,
      adminNotifsRes,
      metaRes,
    ] = await Promise.all([
      supabase.from('users').select('*'),
      supabase.from('faculties').select('*'),
      supabase.from('projects').select('*'),
      supabase.from('enrollments').select('*'),
      supabase.from('hour_logs').select('*'),
      supabase.from('certificates').select('*'),
      supabase.from('final_reports').select('*'),
      supabase.from('announcements').select('*'),
      supabase.from('admin_notifications').select('*'),
      supabase.from('app_metadata').select('*'),
    ]);

    // If users table is empty or errored, return null so we use initial/local data
    if (usersRes.error || !usersRes.data || usersRes.data.length === 0) {
      return null;
    }

    const users = usersRes.data.map((u: any) => ({
      id: Number(u.id),
      name: u.name,
      email: u.email,
      password: u.password,
      role: u.role,
      faculty: u.faculty,
      career: u.career || '',
      cedula: u.cedula || '',
      indice: u.indice || '',
      bio: u.bio || '',
      requiredHours: u.required_hours ? Number(u.required_hours) : undefined,
      active: u.active ?? true,
    }));

    const faculties =
      facultiesRes.data && facultiesRes.data.length > 0
        ? facultiesRes.data.map((f: any) => ({
            name: f.name,
            careers: f.careers || '',
            requiredHours: f.required_hours ? Number(f.required_hours) : undefined,
            active: f.active ?? true,
          }))
        : UPDATED_FACULTIES;

    const projects = (projectsRes.data || []).map((p: any) => ({
      id: Number(p.id),
      title: p.title,
      professorId: Number(p.professor_id),
      professorName: p.professor_name,
      faculty: p.faculty,
      targetCareer: p.target_career || '',
      place: p.place,
      mode: p.mode || 'Presencial',
      schedule: p.schedule || 'Por definir',
      totalSeats: Number(p.total_seats),
      available: Number(p.available),
      hours: Number(p.hours),
      status: p.status,
    }));

    const enrollments = (enrollmentsRes.data || []).map((e: any) => ({
      id: Number(e.id),
      projectId: Number(e.project_id),
      projectTitle: e.project_title,
      studentId: Number(e.student_id),
      studentName: e.student_name,
      cedula: e.cedula,
      faculty: e.faculty,
      professorName: e.professor_name,
      status: e.status,
    }));

    const hourLogs = (hourLogsRes.data || []).map((h: any) => ({
      id: Number(h.id),
      studentId: Number(h.student_id),
      studentName: h.student_name,
      cedula: h.cedula,
      professorName: h.professor_name,
      faculty: h.faculty,
      projectTitle: h.project_title,
      description: h.description,
      evidence: h.evidence,
      evidenceDataUrl: h.evidence_data_url,
      date: h.date,
      hours: Number(h.hours),
      status: h.status,
      rejectReason: h.reject_reason,
    }));

    const certificates = (certificatesRes.data || []).map((c: any) => ({
      id: Number(c.id),
      studentId: Number(c.student_id),
      studentName: c.student_name,
      cedula: c.cedula,
      faculty: c.faculty,
      hours: c.hours,
      folio: c.folio,
      fileName: c.file_name,
      pdfDataUrl: c.pdf_data_url,
      sent: c.sent ?? false,
      sentDate: c.sent_date || '',
    }));

    const finalReports = (finalReportsRes.data || []).map((r: any) => ({
      id: Number(r.id),
      studentId: Number(r.student_id),
      studentName: r.student_name,
      cedula: r.cedula,
      faculty: r.faculty,
      fileName: r.file_name,
      dataUrl: r.data_url,
      date: r.date,
    }));

    const announcements = (announcementsRes.data || []).map((a: any) => ({
      id: Number(a.id),
      audience: a.audience,
      title: a.title,
      body: a.body,
      sender: a.sender,
      senderRole: a.sender_role,
      date: a.date,
      readByProf: a.read_by_prof ?? false,
      readByEst: a.read_by_est ?? false,
    }));

    const adminNotifications = (adminNotifsRes.data || []).map((n: any) => ({
      id: Number(n.id),
      role: n.role,
      studentKey: n.student_key,
      professorName: n.professor_name,
      studentName: n.student_name,
      cedula: n.cedula,
      projectTitle: n.project_title,
      hours: n.hours ? Number(n.hours) : undefined,
      date: n.date,
      read: n.read ?? false,
    }));

    let academicPeriod = INITIAL_DB.academicPeriod;
    let finalReportExample = undefined;
    let careerHours = {};
    let hourRules = INITIAL_DB.hourRules;
    let degreeLevels = INITIAL_DB.degreeLevels;

    (metaRes.data || []).forEach((m: any) => {
      if (m.key === 'academic_period') academicPeriod = m.value;
      if (m.key === 'final_report_example') finalReportExample = m.value;
      if (m.key === 'career_hours') careerHours = m.value;
      if (m.key === 'hour_rules') hourRules = m.value;
      if (m.key === 'degree_levels') degreeLevels = m.value;
    });

    return {
      users,
      faculties,
      degreeLevels,
      careerHours,
      hourRules,
      projects,
      enrollments,
      hourLogs,
      certificates,
      finalReports,
      finalReportExample,
      announcements,
      adminNotifications,
      academicPeriod,
    };
  } catch (err) {
    console.error('Error fetching from Supabase:', err);
    return null;
  }
}

export async function saveDatabaseToSupabase(db: Database): Promise<void> {
  try {
    // 1. Users
    if (db.users && db.users.length > 0) {
      const rows = db.users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        password: u.password,
        role: u.role,
        faculty: u.faculty,
        career: u.career,
        cedula: u.cedula,
        indice: u.indice,
        bio: u.bio,
        required_hours: u.requiredHours,
        active: u.active,
      }));
      await supabase.from('users').upsert(rows, { onConflict: 'id' });
    }

    // 2. Faculties
    if (db.faculties && db.faculties.length > 0) {
      const rows = db.faculties.map((f) => ({
        name: f.name,
        careers: f.careers,
        required_hours: f.requiredHours,
        active: f.active,
      }));
      await supabase.from('faculties').upsert(rows, { onConflict: 'name' });
    }

    // 3. Projects
    if (db.projects) {
      const rows = db.projects.map((p) => ({
        id: p.id,
        title: p.title,
        professor_id: p.professorId,
        professor_name: p.professorName,
        faculty: p.faculty,
        target_career: p.targetCareer,
        place: p.place,
        mode: p.mode,
        schedule: p.schedule,
        total_seats: p.totalSeats,
        available: p.available,
        hours: p.hours,
        status: p.status,
      }));
      if (rows.length > 0) await supabase.from('projects').upsert(rows, { onConflict: 'id' });
    }

    // 4. Enrollments
    if (db.enrollments) {
      const rows = db.enrollments.map((e) => ({
        id: e.id,
        project_id: e.projectId,
        project_title: e.projectTitle,
        student_id: e.studentId,
        student_name: e.studentName,
        cedula: e.cedula,
        faculty: e.faculty,
        professor_name: e.professorName,
        status: e.status,
      }));
      if (rows.length > 0) await supabase.from('enrollments').upsert(rows, { onConflict: 'id' });
    }

    // 5. Hour Logs
    if (db.hourLogs) {
      const rows = db.hourLogs.map((h) => ({
        id: h.id,
        student_id: h.studentId,
        student_name: h.studentName,
        cedula: h.cedula,
        professor_name: h.professorName,
        faculty: h.faculty,
        project_title: h.projectTitle,
        description: h.description,
        evidence: h.evidence,
        evidence_data_url: h.evidenceDataUrl,
        date: h.date,
        hours: h.hours,
        status: h.status,
        reject_reason: h.rejectReason,
      }));
      if (rows.length > 0) await supabase.from('hour_logs').upsert(rows, { onConflict: 'id' });
    }

    // 6. Certificates
    if (db.certificates) {
      const rows = db.certificates.map((c) => ({
        id: c.id,
        student_id: c.studentId,
        student_name: c.studentName,
        cedula: c.cedula,
        faculty: c.faculty,
        hours: c.hours,
        folio: c.folio,
        file_name: c.fileName,
        pdf_data_url: c.pdfDataUrl,
        sent: c.sent,
        sent_date: c.sentDate,
      }));
      if (rows.length > 0) await supabase.from('certificates').upsert(rows, { onConflict: 'id' });
    }

    // 7. Final Reports
    if (db.finalReports) {
      const rows = db.finalReports.map((r) => ({
        id: r.id,
        student_id: r.studentId,
        student_name: r.studentName,
        cedula: r.cedula,
        faculty: r.faculty,
        file_name: r.fileName,
        data_url: r.dataUrl,
        date: r.date,
      }));
      if (rows.length > 0) await supabase.from('final_reports').upsert(rows, { onConflict: 'id' });
    }

    // 8. Announcements
    if (db.announcements) {
      const rows = db.announcements.map((a) => ({
        id: a.id,
        audience: a.audience,
        title: a.title,
        body: a.body,
        sender: a.sender,
        sender_role: a.senderRole,
        date: a.date,
        read_by_prof: a.readByProf,
        read_by_est: a.readByEst,
      }));
      if (rows.length > 0) await supabase.from('announcements').upsert(rows, { onConflict: 'id' });
    }

    // 9. Admin Notifications
    if (db.adminNotifications) {
      const rows = db.adminNotifications.map((n) => ({
        id: n.id,
        role: n.role,
        student_key: n.studentKey,
        professor_name: n.professorName,
        student_name: n.studentName,
        cedula: n.cedula,
        project_title: n.projectTitle,
        hours: n.hours,
        date: n.date,
        read: n.read,
      }));
      if (rows.length > 0) await supabase.from('admin_notifications').upsert(rows, { onConflict: 'id' });
    }

    // 10. Metadata (period, example, rules)
    const metaUpserts = [
      { key: 'academic_period', value: db.academicPeriod },
      { key: 'final_report_example', value: db.finalReportExample },
      { key: 'career_hours', value: db.careerHours },
      { key: 'hour_rules', value: db.hourRules },
      { key: 'degree_levels', value: db.degreeLevels },
    ];
    await supabase.from('app_metadata').upsert(metaUpserts, { onConflict: 'key' });
  } catch (err) {
    console.error('Error saving to Supabase:', err);
  }
}
