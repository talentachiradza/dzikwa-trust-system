/// <reference path="../pb_data/types.d.ts" />

// Education module — extends the existing beneficiary record with education
// level + ICT participation fields, and adds two new collections:
//   * academic_results — per subject, per term scores linked to a beneficiary
//   * attendance       — Present/Absent marks per beneficiary per date
// Both link back to the same Beneficiary ID (relation to beneficiaries).
migrate(
  (app) => {
    const beneficiaries = app.findCollectionByNameOrId("beneficiaries");
    const users = app.findCollectionByNameOrId("users");

    // --- Extend beneficiaries with education-level + ICT fields ---
    if (!beneficiaries.fields.getByName("education_level")) {
      beneficiaries.fields.add(
        new SelectField({
          name: "education_level",
          maxSelect: 1,
          values: ["primary", "secondary", "higher"],
        }),
      );
    }
    if (!beneficiaries.fields.getByName("ict_participation")) {
      beneficiaries.fields.add(new BoolField({ name: "ict_participation" }));
    }
    if (!beneficiaries.fields.getByName("ict_notes")) {
      beneficiaries.fields.add(new TextField({ name: "ict_notes", max: 500 }));
    }
    app.save(beneficiaries);

    // Backfill education_level on seeded records from their grade text.
    const levelFromGrade = (grade) => {
      const g = (grade || "").toLowerCase();
      if (g.includes("form") || g.includes("secondary")) return "secondary";
      if (g.includes("grade") || g.includes("primary")) return "primary";
      if (g.includes("university") || g.includes("college") || g.includes("higher")) return "higher";
      return "";
    };
    const seeded = app.findRecordsByFilter("beneficiaries", "id != ''");
    for (const r of seeded) {
      if (!r.get("education_level")) {
        const lvl = levelFromGrade(r.getString("grade"));
        if (lvl) {
          r.set("education_level", lvl);
          app.save(r);
        }
      }
    }

    // --- academic_results collection ---
    let academic;
    try {
      academic = app.findCollectionByNameOrId("academic_results");
    } catch (_) {
      academic = new Collection({
        type: "base",
        name: "academic_results",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != '' && @request.auth.role != 'board'",
        updateRule: "@request.auth.id != '' && @request.auth.role != 'board'",
        deleteRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'programme_manager'",
        fields: [
          {
            name: "beneficiary",
            type: "relation",
            required: true,
            maxSelect: 1,
            collectionId: beneficiaries.id,
            cascadeDelete: true,
          },
          { name: "term", type: "text", required: true, max: 50 },
          { name: "subject", type: "text", required: true, max: 100 },
          { name: "score", type: "number", min: 0, max: 100 },
          { name: "grade", type: "text", max: 10 },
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
        indexes: [
          "CREATE INDEX idx_academic_beneficiary ON academic_results (beneficiary)",
          "CREATE INDEX idx_academic_term ON academic_results (term)",
        ],
      });
      app.save(academic);
    }

    // --- attendance collection ---
    let attendance;
    try {
      attendance = app.findCollectionByNameOrId("attendance");
    } catch (_) {
      attendance = new Collection({
        type: "base",
        name: "attendance",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != '' && @request.auth.role != 'board'",
        updateRule: "@request.auth.id != '' && @request.auth.role != 'board'",
        deleteRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'programme_manager'",
        fields: [
          {
            name: "beneficiary",
            type: "relation",
            required: true,
            maxSelect: 1,
            collectionId: beneficiaries.id,
            cascadeDelete: true,
          },
          { name: "date", type: "date", required: true },
          {
            name: "status",
            type: "select",
            required: true,
            maxSelect: 1,
            values: ["present", "absent"],
          },
          { name: "notes", type: "text", max: 300 },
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
          "CREATE INDEX idx_attendance_beneficiary ON attendance (beneficiary)",
          "CREATE INDEX idx_attendance_date ON attendance (date)",
        ],
      });
      app.save(attendance);
    }

    // --- Seed sample data so dashboards/widgets are meaningful ---
    let admin = null;
    try {
      admin = app.findAuthRecordByEmail("users", "admin@dzikwatrust.org");
    } catch (_) {}

    const findBid = (bid) => {
      try {
        return app.findFirstRecordByFilter("beneficiaries", "beneficiary_id = '" + bid + "'");
      } catch (_) {
        return null;
      }
    };

    // Academic results across two terms — Chipo (DT-000002) declines in T2,
    // Tadiwa (DT-000001) improves, to exercise the decline flag.
    const academicSeeds = [
      ["DT-000001", "2025 T1", "Mathematics", 72, "B", ""],
      ["DT-000001", "2025 T1", "English", 68, "C", ""],
      ["DT-000001", "2025 T2", "Mathematics", 81, "A", "Strong improvement"],
      ["DT-000001", "2025 T2", "English", 74, "B", ""],
      ["DT-000002", "2025 T1", "Mathematics", 79, "B", ""],
      ["DT-000002", "2025 T1", "English", 83, "A", ""],
      ["DT-000002", "2025 T2", "Mathematics", 61, "C", "Struggled with algebra"],
      ["DT-000002", "2025 T2", "English", 70, "B", ""],
      ["DT-000005", "2025 T1", "Mathematics", 65, "C", ""],
      ["DT-000005", "2025 T2", "Mathematics", 58, "D", "Needs learning support"],
    ];
    for (const s of academicSeeds) {
      const b = findBid(s[0]);
      if (!b) continue;
      try {
        app.findFirstRecordByFilter(
          "academic_results",
          "beneficiary = '" + b.id + "' && term = '" + s[1] + "' && subject = '" + s[2] + "'",
        );
        continue;
      } catch (_) {}
      const rec = new Record(academic);
      rec.set("beneficiary", b.id);
      rec.set("term", s[1]);
      rec.set("subject", s[2]);
      rec.set("score", s[3]);
      rec.set("grade", s[4]);
      rec.set("notes", s[5]);
      if (admin) rec.set("created_by", admin.id);
      app.save(rec);
    }

    // Attendance marks across the last few days for a few beneficiaries.
    const today = new Date();
    const iso = (d) => d.toISOString().slice(0, 10);
    const dayOffset = (n) => {
      const d = new Date(today);
      d.setDate(d.getDate() - n);
      return iso(d);
    };
    const attendanceSeeds = [
      ["DT-000001", dayOffset(1), "present", ""],
      ["DT-000001", dayOffset(2), "present", ""],
      ["DT-000001", dayOffset(3), "absent", "Unwell"],
      ["DT-000002", dayOffset(1), "present", ""],
      ["DT-000002", dayOffset(2), "absent", "Family commitment"],
      ["DT-000002", dayOffset(3), "present", ""],
      ["DT-000005", dayOffset(1), "present", ""],
      ["DT-000005", dayOffset(2), "present", ""],
      ["DT-000006", dayOffset(1), "absent", "Transport issue"],
      ["DT-000006", dayOffset(2), "present", ""],
    ];
    for (const s of attendanceSeeds) {
      const b = findBid(s[0]);
      if (!b) continue;
      try {
        app.findFirstRecordByFilter(
          "attendance",
          "beneficiary = '" + b.id + "' && date = '" + s[1] + "'",
        );
        continue;
      } catch (_) {}
      const rec = new Record(attendance);
      rec.set("beneficiary", b.id);
      rec.set("date", s[1]);
      rec.set("status", s[2]);
      rec.set("notes", s[3]);
      if (admin) rec.set("created_by", admin.id);
      app.save(rec);
    }
  },
  (app) => {
    // Remove added beneficiary fields
    try {
      const b = app.findCollectionByNameOrId("beneficiaries");
      b.fields.removeByName("education_level");
      b.fields.removeByName("ict_participation");
      b.fields.removeByName("ict_notes");
      app.save(b);
    } catch (e) {
      if (!e.message.includes("no rows in result set")) throw e;
    }
    // Drop new collections
    for (const name of ["academic_results", "attendance"]) {
      try {
        app.delete(app.findCollectionByNameOrId(name));
      } catch (e) {
        if (!e.message.includes("no rows in result set")) throw e;
      }
    }
  },
);
