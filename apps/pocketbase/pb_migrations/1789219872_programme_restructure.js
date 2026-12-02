/// <reference path="../pb_data/types.d.ts" />

// Programme taxonomy restructure.
//
// No existing collection data is moved or deleted — Performing Arts,
// Nutrition, Girls' Empowerment (Sisterhood Club) and Edu4Talent records all
// stay in their current collections. This migration only:
//   1. Adds `arts_sports` and `nutrition` to the beneficiaries.programmes
//      select so children can be enrolled in the two new top-level programmes.
//   2. Creates new collections for the new sub-sections / top-level programmes:
//        birth_certificates   (Wellbeing → Birth Certificates & IDs)
//        sports_activities    (Arts & Sports → Sports)
//        field_trips          (Arts & Sports → Field Trips)
//        special_grants       (new top-level: Special Grants)
//        visitors             (new top-level: Visitors, Donations & Volunteers)
//        volunteers           (new top-level: Visitors, Donations & Volunteers)
//   3. Seeds three starting grant records (mostly blank / TBD).
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");
    const beneficiaries = app.findCollectionByNameOrId("beneficiaries");
    const expenditures = app.findCollectionByNameOrId("expenditures");

    // --- 1. Extend beneficiaries.programmes select with new programme ids ---
    const programmesField = beneficiaries.fields.getByName("programmes");
    if (programmesField) {
      const existing = (programmesField.values || []).slice();
      for (const v of ["arts_sports", "nutrition"]) {
        if (!existing.includes(v)) existing.push(v);
      }
      programmesField.values = existing;
      // allow selecting up to all six programmes
      programmesField.maxSelect = 6;
      app.save(beneficiaries);
    }

    // Helper: find-or-create a base collection.
    const findOrCreate = (name, build) => {
      try {
        return app.findCollectionByNameOrId(name);
      } catch (_) {
        const col = build();
        app.save(col);
        return app.findCollectionByNameOrId(name);
      }
    };

    // --- 2a. birth_certificates (Wellbeing → Birth Certificates & IDs) ---
    findOrCreate("birth_certificates", () =>
      new Collection({
        type: "base",
        name: "birth_certificates",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule:
          "@request.auth.role = 'wellbeing_staff' || @request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'",
        updateRule:
          "@request.auth.role = 'wellbeing_staff' || @request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'",
        deleteRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'",
        fields: [
          {
            name: "beneficiary",
            type: "relation",
            required: true,
            maxSelect: 1,
            collectionId: beneficiaries.id,
            cascadeDelete: true,
          },
          { name: "has_birth_certificate", type: "bool" },
          { name: "has_national_id", type: "bool" },
          {
            name: "birth_cert_status",
            type: "select",
            maxSelect: 1,
            values: ["not_started", "applied", "collected"],
          },
          {
            name: "national_id_status",
            type: "select",
            maxSelect: 1,
            values: ["not_started", "applied", "collected"],
          },
          { name: "birth_cert_application_date", type: "date" },
          { name: "birth_cert_collection_date", type: "date" },
          { name: "national_id_application_date", type: "date" },
          { name: "national_id_collection_date", type: "date" },
          { name: "notes", type: "text", max: 1000 },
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
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
        indexes: [
          "CREATE INDEX idx_birthcert_beneficiary ON birth_certificates (beneficiary)",
        ],
      }),
    );

    // --- 2b. sports_activities (Arts & Sports → Sports / Ball Games) ---
    findOrCreate("sports_activities", () =>
      new Collection({
        type: "base",
        name: "sports_activities",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule:
          "@request.auth.role = 'wellbeing_staff' || @request.auth.role = 'education_staff' || @request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'",
        updateRule:
          "@request.auth.role = 'wellbeing_staff' || @request.auth.role = 'education_staff' || @request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'",
        deleteRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'",
        fields: [
          { name: "sport_type", type: "text", required: true, max: 100 },
          { name: "date", type: "date", required: true },
          { name: "participants", type: "number", min: 0 },
          { name: "location", type: "text", max: 200 },
          {
            name: "coach_staff",
            type: "relation",
            maxSelect: 1,
            collectionId: users.id,
            cascadeDelete: false,
          },
          { name: "notes", type: "text", max: 500 },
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
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
        indexes: ["CREATE INDEX idx_sports_date ON sports_activities (date)"],
      }),
    );

    // --- 2c. field_trips (Arts & Sports → Field Trips) ---
    findOrCreate("field_trips", () =>
      new Collection({
        type: "base",
        name: "field_trips",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule:
          "@request.auth.role = 'wellbeing_staff' || @request.auth.role = 'education_staff' || @request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'",
        updateRule:
          "@request.auth.role = 'wellbeing_staff' || @request.auth.role = 'education_staff' || @request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'",
        deleteRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'",
        fields: [
          { name: "destination", type: "text", required: true, max: 200 },
          { name: "date", type: "date", required: true },
          { name: "participants", type: "number", min: 0 },
          { name: "purpose", type: "text", max: 500 },
          {
            name: "staff_accompanying",
            type: "relation",
            maxSelect: 1,
            collectionId: users.id,
            cascadeDelete: false,
          },
          { name: "transport_cost_notes", type: "text", max: 500 },
          { name: "notes", type: "text", max: 500 },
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
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
        indexes: ["CREATE INDEX idx_fieldtrips_date ON field_trips (date)"],
      }),
    );

    // --- 2d. special_grants (new top-level: Special Grants / Funded Projects) ---
    const grants = findOrCreate("special_grants", () =>
      new Collection({
        type: "base",
        name: "special_grants",
        listRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager' || @request.auth.role = 'finance_staff' || @request.auth.role = 'me_staff' || @request.auth.role = 'board'",
        viewRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager' || @request.auth.role = 'finance_staff' || @request.auth.role = 'me_staff' || @request.auth.role = 'board'",
        createRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'finance_staff' || @request.auth.role = 'programme_manager'",
        updateRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'finance_staff' || @request.auth.role = 'programme_manager'",
        deleteRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive'",
        fields: [
          { name: "funder_name", type: "text", required: true, max: 200 },
          { name: "grant_name", type: "text", required: true, max: 200 },
          { name: "grant_reference", type: "text", max: 100 },
          { name: "start_date", type: "date" },
          { name: "end_date", type: "date" },
          { name: "total_amount", type: "number", min: 0 },
          { name: "currency", type: "text", max: 10 },
          {
            name: "programmes",
            type: "select",
            maxSelect: 5,
            values: ["education", "wellbeing", "arts_sports", "nutrition", "refosec"],
          },
          { name: "objectives", type: "text", max: 2000 },
          {
            name: "reporting_frequency",
            type: "select",
            maxSelect: 1,
            values: ["quarterly", "semi_annual", "annual", "other"],
          },
          { name: "next_reporting_deadline", type: "date" },
          {
            name: "status",
            type: "select",
            maxSelect: 1,
            values: ["active", "completed", "report_due", "overdue"],
          },
          {
            name: "linked_expenditures",
            type: "relation",
            maxSelect: 50,
            collectionId: expenditures.id,
            cascadeDelete: false,
          },
          {
            name: "linked_beneficiaries",
            type: "relation",
            maxSelect: 50,
            collectionId: beneficiaries.id,
            cascadeDelete: false,
          },
          { name: "notes", type: "text", max: 2000 },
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
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
        indexes: [
          "CREATE INDEX idx_grants_status ON special_grants (status)",
          "CREATE INDEX idx_grants_deadline ON special_grants (next_reporting_deadline)",
        ],
      }),
    );

    // --- 2e. visitors (Visitors, Donations & Volunteers) ---
    findOrCreate("visitors", () =>
      new Collection({
        type: "base",
        name: "visitors",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != '' && @request.auth.role != 'board'",
        updateRule: "@request.auth.id != '' && @request.auth.role != 'board'",
        deleteRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'",
        fields: [
          { name: "visitor_name", type: "text", required: true, max: 200 },
          { name: "organisation", type: "text", max: 200 },
          { name: "visit_date", type: "date", required: true },
          { name: "purpose", type: "text", max: 500 },
          {
            name: "hosted_by",
            type: "relation",
            maxSelect: 1,
            collectionId: users.id,
            cascadeDelete: false,
          },
          { name: "notes", type: "text", max: 1000 },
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
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
        indexes: ["CREATE INDEX idx_visitors_date ON visitors (visit_date)"],
      }),
    );

    // --- 2f. volunteers (Visitors, Donations & Volunteers) ---
    findOrCreate("volunteers", () =>
      new Collection({
        type: "base",
        name: "volunteers",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != '' && @request.auth.role != 'board'",
        updateRule: "@request.auth.id != '' && @request.auth.role != 'board'",
        deleteRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'",
        fields: [
          { name: "volunteer_name", type: "text", required: true, max: 200 },
          { name: "contact_email", type: "email" },
          { name: "contact_phone", type: "text", max: 100 },
          { name: "skill_area", type: "text", max: 300 },
          { name: "start_date", type: "date" },
          {
            name: "status",
            type: "select",
            maxSelect: 1,
            values: ["active", "inactive"],
          },
          { name: "hours_logged", type: "number", min: 0 },
          {
            name: "supervising_staff",
            type: "relation",
            maxSelect: 1,
            collectionId: users.id,
            cascadeDelete: false,
          },
          { name: "notes", type: "text", max: 1000 },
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
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
        indexes: ["CREATE INDEX idx_volunteers_status ON volunteers (status)"],
      }),
    );

    // --- 3. Seed three starting grant records (mostly blank / TBD) ---
    const grantSeeds = [
      {
        funder_name: "Finnish Ministry for Foreign Affairs (MFA)",
        grant_name: "Finnish MFA Grant",
        status: "active",
        reporting_frequency: "annual",
      },
      {
        funder_name: "OAK Foundation",
        grant_name: "OAK Foundation Grant",
        status: "active",
        reporting_frequency: "quarterly",
      },
      {
        funder_name: "Boys Empowerment for Gender Equality",
        grant_name: "Boys Empowerment for Gender Equality",
        status: "active",
        reporting_frequency: "quarterly",
      },
    ];
    for (const g of grantSeeds) {
      // idempotent — skip if a grant with this funder_name already exists
      try {
        app.findFirstRecordByFilter(
          "special_grants",
          "funder_name = '" + g.funder_name.replace(/'/g, "\\'") + "'",
        );
        continue;
      } catch (_) {}
      const rec = new Record(grants);
      rec.set("funder_name", g.funder_name);
      rec.set("grant_name", g.grant_name);
      rec.set("status", g.status);
      rec.set("reporting_frequency", g.reporting_frequency);
      rec.set("currency", "USD");
      app.save(rec);
    }
  },
  (app) => {
    // Revert: drop new collections and restore beneficiaries.programmes values.
    for (const name of [
      "birth_certificates",
      "sports_activities",
      "field_trips",
      "special_grants",
      "visitors",
      "volunteers",
    ]) {
      try {
        app.delete(app.findCollectionByNameOrId(name));
      } catch (e) {
        if (!e.message.includes("no rows in result set")) throw e;
      }
    }
    try {
      const b = app.findCollectionByNameOrId("beneficiaries");
      const f = b.fields.getByName("programmes");
      if (f) {
        f.values = ["education", "wellbeing", "edu4talent", "refosec"];
        f.maxSelect = 4;
        app.save(b);
      }
    } catch (e) {
      if (!e.message.includes("no rows in result set")) throw e;
    }
  },
);
