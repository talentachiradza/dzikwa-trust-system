/// <reference path="../pb_data/types.d.ts" />

// Edu4Talent module — sport, arts, mentorship and talent-to-opportunity pipeline.
// Extends the beneficiary record with career-profile fields and adds four
// collections:
//   * mentoring_sessions   — mentor meetings linked to a beneficiary
//   * training_records     — courses / certifications linked to a beneficiary
//   * opportunities        — corporate-partner opportunities with tagged matches
//   * opportunity_history  — placement outcomes (internship / employment /
//                            entrepreneurship) linking a beneficiary to an
//                            opportunity, forming the career-journey timeline
migrate(
  (app) => {
    const beneficiaries = app.findCollectionByNameOrId("beneficiaries");
    const users = app.findCollectionByNameOrId("users");

    // --- Extend beneficiaries with Edu4Talent career-profile fields ---
    if (!beneficiaries.fields.getByName("career_interests")) {
      beneficiaries.fields.add(new TextField({ name: "career_interests", max: 500 }));
    }
    if (!beneficiaries.fields.getByName("skills")) {
      beneficiaries.fields.add(new TextField({ name: "skills", max: 500 }));
    }
    if (!beneficiaries.fields.getByName("talents")) {
      beneficiaries.fields.add(new TextField({ name: "talents", max: 500 }));
    }
    if (!beneficiaries.fields.getByName("sponsorship_status")) {
      beneficiaries.fields.add(
        new SelectField({
          name: "sponsorship_status",
          maxSelect: 1,
          values: ["none", "partial", "full", "seeking"],
        }),
      );
    }
    app.save(beneficiaries);

    // Shared access rules — Edu4Talent staff + oversight roles may write.
    const eduWrite =
      "@request.auth.role = 'edu4talent_staff' || @request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'";
    const eduDelete =
      "@request.auth.role = 'admin' || @request.auth.role = 'programme_manager'";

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

    // --- mentoring_sessions ---
    let mentoring;
    try {
      mentoring = app.findCollectionByNameOrId("mentoring_sessions");
    } catch (_) {
      mentoring = new Collection({
        type: "base",
        name: "mentoring_sessions",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: eduWrite,
        updateRule: eduWrite,
        deleteRule: eduDelete,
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
          { name: "mentor_name", type: "text", max: 200 },
          { name: "topic", type: "text", max: 200 },
          { name: "notes", type: "text", max: 500 },
          ...auditedFields(users),
        ],
        indexes: [
          "CREATE INDEX idx_mentoring_beneficiary ON mentoring_sessions (beneficiary)",
          "CREATE INDEX idx_mentoring_date ON mentoring_sessions (date)",
        ],
      });
      app.save(mentoring);
    }

    // --- training_records ---
    let training;
    try {
      training = app.findCollectionByNameOrId("training_records");
    } catch (_) {
      training = new Collection({
        type: "base",
        name: "training_records",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: eduWrite,
        updateRule: eduWrite,
        deleteRule: eduDelete,
        fields: [
          {
            name: "beneficiary",
            type: "relation",
            required: true,
            maxSelect: 1,
            collectionId: beneficiaries.id,
            cascadeDelete: true,
          },
          { name: "date", type: "date" },
          { name: "course_name", type: "text", required: true, max: 200 },
          {
            name: "status",
            type: "select",
            maxSelect: 1,
            values: ["in_progress", "completed"],
          },
          { name: "certificate", type: "text", max: 200 },
          { name: "notes", type: "text", max: 500 },
          ...auditedFields(users),
        ],
        indexes: [
          "CREATE INDEX idx_training_beneficiary ON training_records (beneficiary)",
        ],
      });
      app.save(training);
    }

    // --- opportunities ---
    let opportunities;
    try {
      opportunities = app.findCollectionByNameOrId("opportunities");
    } catch (_) {
      opportunities = new Collection({
        type: "base",
        name: "opportunities",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: eduWrite,
        updateRule: eduWrite,
        deleteRule: eduDelete,
        fields: [
          { name: "company_name", type: "text", required: true, max: 200 },
          { name: "description", type: "text", max: 1000 },
          { name: "required_skills", type: "text", max: 500 },
          { name: "date_posted", type: "date" },
          {
            name: "status",
            type: "select",
            maxSelect: 1,
            values: ["open", "closed"],
          },
          {
            name: "matched_beneficiaries",
            type: "relation",
            maxSelect: 50,
            collectionId: beneficiaries.id,
            cascadeDelete: false,
          },
          ...auditedFields(users),
        ],
        indexes: ["CREATE INDEX idx_opportunities_status ON opportunities (status)"],
      });
      app.save(opportunities);
    }

    // --- opportunity_history (career-journey placements) ---
    let history;
    try {
      history = app.findCollectionByNameOrId("opportunity_history");
    } catch (_) {
      history = new Collection({
        type: "base",
        name: "opportunity_history",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: eduWrite,
        updateRule: eduWrite,
        deleteRule: eduDelete,
        fields: [
          {
            name: "beneficiary",
            type: "relation",
            required: true,
            maxSelect: 1,
            collectionId: beneficiaries.id,
            cascadeDelete: true,
          },
          {
            name: "opportunity",
            type: "relation",
            maxSelect: 1,
            collectionId: opportunities.id,
            cascadeDelete: false,
          },
          { name: "date", type: "date", required: true },
          {
            name: "placement_type",
            type: "select",
            maxSelect: 1,
            values: ["internship", "employment", "entrepreneurship"],
          },
          {
            name: "outcome",
            type: "select",
            maxSelect: 1,
            values: ["pending", "placed", "declined", "completed"],
          },
          { name: "notes", type: "text", max: 500 },
          ...auditedFields(users),
        ],
        indexes: [
          "CREATE INDEX idx_ophist_beneficiary ON opportunity_history (beneficiary)",
          "CREATE INDEX idx_ophist_date ON opportunity_history (date)",
        ],
      });
      app.save(history);
    }

    // --- Seed sample data ---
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

    // Backfill career-profile fields on a couple of enrolled children.
    const profileSeeds = [
      ["DT-000002", "Acting, media production", "Public speaking, drama, creative writing", "Performing arts, storytelling", "partial"],
      ["DT-000006", "Professional football, sports coaching", "Football, athletics, teamwork", "Sport, fitness", "seeking"],
      ["DT-000004", "Carpentry, construction trades", "Woodwork, problem-solving", "Technical crafts", "full"],
    ];
    for (const s of profileSeeds) {
      const b = findBid(s[0]);
      if (!b) continue;
      b.set("career_interests", s[1]);
      b.set("skills", s[2]);
      b.set("talents", s[3]);
      b.set("sponsorship_status", s[4]);
      app.save(b);
    }

    const today = new Date();
    const iso = (d) => d.toISOString().slice(0, 10);
    const dayOffset = (n) => {
      const d = new Date(today);
      d.setDate(d.getDate() - n);
      return iso(d);
    };

    // Mentoring sessions
    const mentoringSeeds = [
      ["DT-000002", dayOffset(6), "Mrs. Ncube", "Career pathways in creative arts", "Explored college options and portfolio building."],
      ["DT-000006", dayOffset(13), "Coach Moyo", "Sports discipline & nutrition", "Set termly fitness goals."],
      ["DT-000004", dayOffset(40), "Mr. Banda", "Transition planning after O-Levels", "Linked to RefoSec alumni mentorship."],
    ];
    for (const s of mentoringSeeds) {
      const b = findBid(s[0]);
      if (!b) continue;
      const rec = new Record(mentoring);
      rec.set("beneficiary", b.id);
      rec.set("date", s[1]);
      rec.set("mentor_name", s[2]);
      rec.set("topic", s[3]);
      rec.set("notes", s[4]);
      if (admin) rec.set("created_by", admin.id);
      app.save(rec);
    }

    // Training records
    const trainingSeeds = [
      ["DT-000002", dayOffset(20), "Drama & stagecraft basics", "completed", "Certificate of participation", "Termly workshop with local theatre."],
      ["DT-000006", dayOffset(10), "Sports leadership level 1", "in_progress", "", "Coaching fundamentals."],
      ["DT-000004", dayOffset(60), "Carpentry foundations", "completed", "Trade certificate", "Six-week vocational course."],
    ];
    for (const s of trainingSeeds) {
      const b = findBid(s[0]);
      if (!b) continue;
      const rec = new Record(training);
      rec.set("beneficiary", b.id);
      rec.set("date", s[1]);
      rec.set("course_name", s[2]);
      rec.set("status", s[3]);
      rec.set("certificate", s[4]);
      rec.set("notes", s[5]);
      if (admin) rec.set("created_by", admin.id);
      app.save(rec);
    }

    // Opportunities
    const oppSeeds = [
      ["Delta Corporation", "Holiday internship in marketing & events team.", "Communication, creativity, teamwork", dayOffset(5), "open", ["DT-000002"]],
      ["Highlanders FC Academy", "Football scholarship and coaching trainee placement.", "Football, fitness, discipline", dayOffset(12), "open", ["DT-000006"]],
      ["Local Carpentry Cooperative", "Apprenticeship in furniture making.", "Woodwork, attention to detail", dayOffset(30), "closed", ["DT-000004"]],
    ];
    const oppIds = {};
    for (const s of oppSeeds) {
      const rec = new Record(opportunities);
      rec.set("company_name", s[0]);
      rec.set("description", s[1]);
      rec.set("required_skills", s[2]);
      rec.set("date_posted", s[3]);
      rec.set("status", s[4]);
      const matched = (s[5] || []).map(findBid).filter(Boolean).map((b) => b.id);
      if (matched.length) rec.set("matched_beneficiaries", matched);
      if (admin) rec.set("created_by", admin.id);
      app.save(rec);
      oppIds[s[0]] = rec.id;
    }

    // Opportunity history (placements forming the career journey)
    const historySeeds = [
      ["DT-000004", oppIds["Local Carpentry Cooperative"], dayOffset(15), "employment", "placed", "Started apprenticeship; weekly stipend."],
      ["DT-000002", oppIds["Delta Corporation"], dayOffset(2), "internship", "pending", "Interview scheduled for next week."],
    ];
    for (const s of historySeeds) {
      const b = findBid(s[0]);
      if (!b) continue;
      const rec = new Record(history);
      rec.set("beneficiary", b.id);
      if (s[1]) rec.set("opportunity", s[1]);
      rec.set("date", s[2]);
      rec.set("placement_type", s[3]);
      rec.set("outcome", s[4]);
      rec.set("notes", s[5]);
      if (admin) rec.set("created_by", admin.id);
      app.save(rec);
    }
  },
  (app) => {
    // Remove beneficiary career-profile fields
    try {
      const b = app.findCollectionByNameOrId("beneficiaries");
      b.fields.removeByName("career_interests");
      b.fields.removeByName("skills");
      b.fields.removeByName("talents");
      b.fields.removeByName("sponsorship_status");
      app.save(b);
    } catch (e) {
      if (!e.message.includes("no rows in result set")) throw e;
    }
    for (const name of [
      "opportunity_history",
      "opportunities",
      "training_records",
      "mentoring_sessions",
    ]) {
      try {
        app.delete(app.findCollectionByNameOrId(name));
      } catch (e) {
        if (!e.message.includes("no rows in result set")) throw e;
      }
    }
  },
);
