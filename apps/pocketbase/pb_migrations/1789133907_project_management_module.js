/// <reference path="../pb_data/types.d.ts" />

// Project Management module — projects that can belong to any programme
// (Education, Wellbeing, Edu4Talent, RefoSec), with budget, responsible staff,
// status, and a simple milestone checklist (separate project_milestones
// collection linked to each project).
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");

    // --- projects ---
    let projects;
    try {
      projects = app.findCollectionByNameOrId("projects");
    } catch (_) {
      projects = new Collection({
        type: "base",
        name: "projects",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'",
        updateRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'",
        deleteRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'",
        fields: [
          { name: "project_name", type: "text", required: true, max: 200 },
          { name: "objective", type: "text", max: 1000 },
          {
            name: "programme",
            type: "select",
            required: true,
            maxSelect: 1,
            values: ["education", "wellbeing", "edu4talent", "refosec"],
          },
          { name: "start_date", type: "date" },
          { name: "end_date", type: "date" },
          { name: "budget", type: "number", min: 0 },
          { name: "currency", type: "text", max: 10 },
          {
            name: "responsible_staff",
            type: "relation",
            maxSelect: 1,
            collectionId: users.id,
            cascadeDelete: false,
          },
          {
            name: "status",
            type: "select",
            required: true,
            maxSelect: 1,
            values: ["on_track", "needs_attention", "delayed", "completed"],
          },
          { name: "notes", type: "text", max: 1000 },
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
          {
            name: "created_by",
            type: "relation",
            maxSelect: 1,
            collectionId: users.id,
            cascadeDelete: false,
          },
          {
            name: "updated_by",
            type: "relation",
            maxSelect: 1,
            collectionId: users.id,
            cascadeDelete: false,
          },
        ],
        indexes: [
          "CREATE INDEX idx_projects_programme ON projects (programme)",
          "CREATE INDEX idx_projects_status ON projects (status)",
        ],
      });
      app.save(projects);
    }

    // --- project_milestones ---
    let milestones;
    try {
      milestones = app.findCollectionByNameOrId("project_milestones");
    } catch (_) {
      milestones = new Collection({
        type: "base",
        name: "project_milestones",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'",
        updateRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'",
        deleteRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'programme_manager'",
        fields: [
          {
            name: "project",
            type: "relation",
            required: true,
            maxSelect: 1,
            collectionId: projects.id,
            cascadeDelete: true,
          },
          { name: "title", type: "text", required: true, max: 200 },
          { name: "done", type: "bool" },
          { name: "due_date", type: "date" },
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
          {
            name: "created_by",
            type: "relation",
            maxSelect: 1,
            collectionId: users.id,
            cascadeDelete: false,
          },
          {
            name: "updated_by",
            type: "relation",
            maxSelect: 1,
            collectionId: users.id,
            cascadeDelete: false,
          },
        ],
        indexes: [
          "CREATE INDEX idx_milestones_project ON project_milestones (project)",
        ],
      });
      app.save(milestones);
    }

    // --- seed sample projects + milestones ---
    let admin = null;
    try {
      admin = app.findAuthRecordByEmail("users", "admin@dzikwatrust.org");
    } catch (_) {}

    const seedProjects = [
      ["Back-to-School Fees Drive 2026", "Cover school fees and uniforms for 60 active learners across Dzivarasekwa primary and secondary schools.", "education", "2026-01-15", "2026-12-15", 18000, "USD", "on_track", "Termly disbursements aligned with school calendars."],
      ["School Nutrition & Food Parcels", "Provide monthly food parcels and school-feeding support to 40 vulnerable households.", "wellbeing", "2026-02-01", "2026-11-30", 9600, "USD", "needs_attention", "Rising food prices have stretched the per-household budget."],
      ["Talent Pathways Coaching Programme", "Weekend sports and arts coaching for 35 Edu4Talent children, leading to a termly showcase.", "edu4talent", "2026-03-01", "2026-10-31", 7200, "USD", "on_track", "Partner coaches from Moyo Holdings volunteer quarterly."],
      ["Dzivarasekwa Catchment Reforestation", "Plant 2,000 indigenous trees with survival follow-up across the Dzivarasekwa 2 catchment.", "refosec", "2026-04-01", "2027-03-31", 5400, "USD", "delayed", "Delayed by late onset of rains; replanting window shifted."],
      ["ICT Lab Setup", "Equip a 20-seat ICT lab at the Dzivarasekwa 1 centre for digital literacy classes.", "education", "2026-05-01", "2026-09-30", 15000, "USD", "on_track", "Hardware procured; software installation in progress."],
    ];

    const createdProjects = [];
    for (const p of seedProjects) {
      const [name, objective, programme, start, end, budget, currency, status, notes] = p;
      try {
        app.findFirstRecordByFilter("projects", "project_name = '" + name.replace(/'/g, "''") + "'");
        continue;
      } catch (_) {}
      const rec = new Record(projects);
      rec.set("project_name", name);
      rec.set("objective", objective);
      rec.set("programme", programme);
      rec.set("start_date", start);
      rec.set("end_date", end);
      rec.set("budget", budget);
      rec.set("currency", currency);
      rec.set("status", status);
      rec.set("notes", notes);
      if (admin) {
        rec.set("responsible_staff", admin.id);
        rec.set("created_by", admin.id);
        rec.set("updated_by", admin.id);
      }
      app.save(rec);
      createdProjects.push({ id: rec.id, name });
    }

    const milestoneSets = {
      "Back-to-School Fees Drive 2026": [
        ["Confirm beneficiary list with schools", true, "2026-01-31"],
        ["Term 1 fees disbursed", true, "2026-02-15"],
        ["Uniforms procured", true, "2026-03-10"],
        ["Term 2 fees disbursed", false, "2026-05-15"],
        ["Term 3 fees disbursed", false, "2026-09-01"],
      ],
      "School Nutrition & Food Parcels": [
        ["Identify 40 vulnerable households", true, "2026-02-15"],
        ["First food parcel distribution", true, "2026-03-01"],
        ["Review per-household budget", false, "2026-06-30"],
        ["Mid-year nutrition assessment", false, "2026-08-15"],
      ],
      "Talent Pathways Coaching Programme": [
        ["Recruit volunteer coaches", true, "2026-03-10"],
        ["Launch weekend sessions", true, "2026-03-22"],
        ["Termly showcase event", false, "2026-06-30"],
        ["End-of-year showcase", false, "2026-10-31"],
      ],
      "Dzivarasekwa Catchment Reforestation": [
        ["Source 2,000 indigenous seedlings", true, "2026-04-15"],
        ["Community planting day", false, "2026-11-30"],
        ["Survival follow-up survey", false, "2027-02-28"],
      ],
      "ICT Lab Setup": [
        ["Procure 20 workstations", true, "2026-06-01"],
        ["Install networking & power", true, "2026-07-15"],
        ["Software installation", false, "2026-08-30"],
        ["Launch digital literacy classes", false, "2026-09-30"],
      ],
    };

    for (const proj of createdProjects) {
      const set = milestoneSets[proj.name] || [];
      for (const [title, done, due] of set) {
        const rec = new Record(milestones);
        rec.set("project", proj.id);
        rec.set("title", title);
        rec.set("done", done);
        rec.set("due_date", due);
        if (admin) {
          rec.set("created_by", admin.id);
          rec.set("updated_by", admin.id);
        }
        app.save(rec);
      }
    }
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId("project_milestones"));
    } catch (e) {
      if (!e.message.includes("no rows in result set")) throw e;
    }
    try {
      app.delete(app.findCollectionByNameOrId("projects"));
    } catch (e) {
      if (!e.message.includes("no rows in result set")) throw e;
    }
  },
);
