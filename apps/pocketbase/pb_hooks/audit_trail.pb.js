/// <reference path="../pb_data/types.d.ts" />

// Audit trail — stamps the authenticated staff member onto every record that
// declares created_by / updated_by relation fields. This gives donor and board
// reporting a reliable "who did what, when" trail without relying on the
// frontend to send it. Add a collection name below to extend it to future
// modules.
const AUDITED_COLLECTIONS = [
  "beneficiaries",
  "academic_results",
  "attendance",
  "nutrition_activities",
  "healthcare_activities",
  "girls_empowerment_sessions",
  "performing_arts_sessions",
  "mentoring_sessions",
  "training_records",
  "opportunities",
  "opportunity_history",
  "reforestation_events",
  "agriculture_projects",
  "livestock_records",
  "sponsors",
  "sponsor_communications",
  "donors",
  "donations",
  "projects",
  "project_milestones",
  "documents",
  "staff_attendance",
  "assets",
  // Finance + M&E module collections (created in later phases but were
  // missing from the original hook list — added during the security audit).
  "budgets",
  "expenditures",
  "indicators",
  "results_chains",
  // Programme restructure — new collections.
  "birth_certificates",
  "sports_activities",
  "field_trips",
  "special_grants",
  "visitors",
  "volunteers",
  // Time & Attendance + Leave Management.
  "attendance_clock",
  "leave_requests",
];

onRecordCreateRequest((e) => {
  if (e.request && e.request.auth) {
    const id = e.request.auth.id;
    if (e.record.fields.getByName("created_by")) e.record.set("created_by", id);
    if (e.record.fields.getByName("updated_by")) e.record.set("updated_by", id);
  }
  e.next();
}, AUDITED_COLLECTIONS);

onRecordUpdateRequest((e) => {
  if (e.request && e.request.auth) {
    if (e.record.fields.getByName("updated_by")) {
      e.record.set("updated_by", e.request.auth.id);
    }
  }
  e.next();
}, AUDITED_COLLECTIONS);
