/// <reference path="../pb_data/types.d.ts" />

// Finance module — budgets and expenditures linked to the existing Projects
// collection. Financial figures are restricted server-side to Finance Staff,
// Admin and Executive Management only (programme staff cannot see money, even
// for their own programme's projects). Donor funding is read from the existing
// `donations` collection — no new donor/donation tables are created here.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");
    const projects = app.findCollectionByNameOrId("projects");

    const financeRule =
      "@request.auth.role = 'finance_staff' || @request.auth.role = 'admin' || @request.auth.role = 'executive'";
    const financeDelete =
      "@request.auth.role = 'admin' || @request.auth.role = 'executive'";

    const auditedFields = (usersCol) => [
      {
        name: "created_by",
        type: "relation",
        maxSelect: 1,
        collectionId: usersCol.id,
        cascadeDelete: false,
      },
      {
        name: "updated_by",
        type: "relation",
        maxSelect: 1,
        collectionId: usersCol.id,
        cascadeDelete: false,
      },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ];

    // --- budgets ---
    // One budget record per project. `line_items` is a JSON array of
    // { category, amount, description } for the category breakdown.
    let budgets;
    try {
      budgets = app.findCollectionByNameOrId("budgets");
    } catch (_) {
      budgets = new Collection({
        type: "base",
        name: "budgets",
        listRule: financeRule,
        viewRule: financeRule,
        createRule: financeRule,
        updateRule: financeRule,
        deleteRule: financeDelete,
        fields: [
          {
            name: "project",
            type: "relation",
            required: true,
            maxSelect: 1,
            collectionId: projects.id,
            cascadeDelete: true,
          },
          { name: "total_amount", type: "number", required: true, min: 0 },
          { name: "currency", type: "text", max: 10 },
          { name: "period_start", type: "date" },
          { name: "period_end", type: "date" },
          { name: "line_items", type: "json", maxSize: 100000 },
          { name: "notes", type: "text", max: 1000 },
          ...auditedFields(users),
        ],
        indexes: [
          "CREATE INDEX idx_budgets_project ON budgets (project)",
        ],
      });
      app.save(budgets);
    }

    // --- expenditures ---
    let expenditures;
    try {
      expenditures = app.findCollectionByNameOrId("expenditures");
    } catch (_) {
      expenditures = new Collection({
        type: "base",
        name: "expenditures",
        listRule: financeRule,
        viewRule: financeRule,
        createRule: financeRule,
        updateRule: financeRule,
        deleteRule: financeDelete,
        fields: [
          {
            name: "project",
            type: "relation",
            required: true,
            maxSelect: 1,
            collectionId: projects.id,
            cascadeDelete: true,
          },
          {
            name: "budget",
            type: "relation",
            maxSelect: 1,
            collectionId: budgets.id,
            cascadeDelete: false,
          },
          { name: "date", type: "date", required: true },
          { name: "amount", type: "number", required: true, min: 0 },
          { name: "currency", type: "text", max: 10 },
          {
            name: "category",
            type: "select",
            maxSelect: 1,
            values: ["staff", "materials", "transport", "other"],
          },
          { name: "description", type: "text", max: 500 },
          {
            name: "approved_by",
            type: "relation",
            maxSelect: 1,
            collectionId: users.id,
            cascadeDelete: false,
          },
          {
            name: "receipt",
            type: "file",
            maxSelect: 1,
            maxSize: 10485760,
            mimeTypes: [
              "image/jpeg",
              "image/png",
              "image/webp",
              "image/gif",
              "application/pdf",
              "application/msword",
              "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
              "application/vnd.ms-excel",
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
              "text/plain",
            ],
          },
          { name: "notes", type: "text", max: 1000 },
          ...auditedFields(users),
        ],
        indexes: [
          "CREATE INDEX idx_expenditures_project ON expenditures (project)",
          "CREATE INDEX idx_expenditures_date ON expenditures (date)",
          "CREATE INDEX idx_expenditures_category ON expenditures (category)",
        ],
      });
      app.save(expenditures);
    }

    // --- seed sample budgets + expenditures for the seeded projects ---
    let admin = null;
    try {
      admin = app.findAuthRecordByEmail("users", "admin@dzikwatrust.org");
    } catch (_) {}

    const findProject = (name) => {
      try {
        return app.findFirstRecordByFilter(
          "projects",
          "project_name = '" + name.replace(/'/g, "''") + "'",
        );
      } catch (_) {
        return null;
      }
    };

    const seedBudgets = [
      ["Back-to-School Fees Drive 2026", 18000, "USD", "2026-01-15", "2026-12-15", [
        { category: "staff", amount: 3000, description: "Programme staff stipends" },
        { category: "materials", amount: 9000, description: "School fees & uniforms" },
        { category: "transport", amount: 1500, description: "School visits" },
        { category: "other", amount: 4500, description: "Monitoring & admin" },
      ], "Aligned with termly disbursements."],
      ["School Nutrition & Food Parcels", 9600, "USD", "2026-02-01", "2026-11-30", [
        { category: "materials", amount: 7000, description: "Food parcels & school feeding" },
        { category: "transport", amount: 1600, description: "Parcel distribution" },
        { category: "staff", amount: 1000, description: "Coordinator stipend" },
      ], "Per-household budget under pressure from food inflation."],
      ["ICT Lab Setup", 15000, "USD", "2026-05-01", "2026-09-30", [
        { category: "materials", amount: 11000, description: "20 workstations & networking" },
        { category: "staff", amount: 2000, description: "Trainer stipend" },
        { category: "other", amount: 2000, description: "Software licensing" },
      ], "Hardware procured; software install in progress."],
    ];

    const budgetByProject = {};
    for (const b of seedBudgets) {
      const [pname, total, currency, start, end, items, notes] = b;
      const proj = findProject(pname);
      if (!proj) continue;
      try {
        app.findFirstRecordByFilter("budgets", "project = '" + proj.id + "'");
        continue;
      } catch (_) {}
      const rec = new Record(budgets);
      rec.set("project", proj.id);
      rec.set("total_amount", total);
      rec.set("currency", currency);
      rec.set("period_start", start);
      rec.set("period_end", end);
      rec.set("line_items", items);
      rec.set("notes", notes);
      if (admin) {
        rec.set("created_by", admin.id);
        rec.set("updated_by", admin.id);
      }
      app.save(rec);
      budgetByProject[pname] = rec.id;
    }

    const seedExpenditures = [
      ["Back-to-School Fees Drive 2026", "Back-to-School Fees Drive 2026", "2026-02-10", 4500, "USD", "materials", "Term 1 fees disbursement", "2026-02-15"],
      ["Back-to-School Fees Drive 2026", "Back-to-School Fees Drive 2026", "2026-03-05", 1200, "USD", "materials", "Uniforms procured", "2026-03-10"],
      ["Back-to-School Fees Drive 2026", "Back-to-School Fees Drive 2026", "2026-02-20", 300, "USD", "transport", "School visit transport", ""],
      ["School Nutrition & Food Parcels", "School Nutrition & Food Parcels", "2026-03-01", 1800, "USD", "materials", "First food parcel distribution", "2026-03-02"],
      ["School Nutrition & Food Parcels", "School Nutrition & Food Parcels", "2026-04-01", 1750, "USD", "materials", "April parcel distribution", "2026-04-03"],
      ["ICT Lab Setup", "ICT Lab Setup", "2026-06-05", 8200, "USD", "materials", "20 workstations procured", "2026-06-10"],
      ["ICT Lab Setup", "ICT Lab Setup", "2026-07-16", 1400, "USD", "other", "Networking & power installation", "2026-07-20"],
    ];

    for (const e of seedExpenditures) {
      const [pname, bname, date, amount, currency, category, desc, approved] = e;
      const proj = findProject(pname);
      if (!proj) continue;
      const rec = new Record(expenditures);
      rec.set("project", proj.id);
      if (budgetByProject[bname]) rec.set("budget", budgetByProject[bname]);
      rec.set("date", date);
      rec.set("amount", amount);
      rec.set("currency", currency);
      rec.set("category", category);
      rec.set("description", desc);
      if (admin) {
        rec.set("approved_by", admin.id);
        rec.set("created_by", admin.id);
        rec.set("updated_by", admin.id);
      }
      app.save(rec);
    }
  },
  (app) => {
    for (const name of ["expenditures", "budgets"]) {
      try {
        app.delete(app.findCollectionByNameOrId(name));
      } catch (e) {
        if (!e.message.includes("no rows in result set")) throw e;
      }
    }
  },
);
