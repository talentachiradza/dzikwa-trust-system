/// <reference path="../pb_data/types.d.ts" />

// Wellbeing module — four activity collections, all attributable to the
// central beneficiary registry where relevant. Healthcare records are
// sensitive: only Wellbeing Staff, Admin and Executive Management may view
// or edit them; the access rules enforce that server-side.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");

    // Shared rule helpers
    const wellbeingWrite =
      "@request.auth.role = 'wellbeing_staff' || @request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'";
    const wellbeingDelete =
      "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'";
    // Healthcare is restricted — only wellbeing staff + admin + executive.
    const restrictedRule =
      "@request.auth.role = 'wellbeing_staff' || @request.auth.role = 'admin' || @request.auth.role = 'executive'";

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

    // --- nutrition_activities ---
    let nutrition;
    try {
      nutrition = app.findCollectionByNameOrId("nutrition_activities");
    } catch (_) {
      nutrition = new Collection({
        type: "base",
        name: "nutrition_activities",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: wellbeingWrite,
        updateRule: wellbeingWrite,
        deleteRule: wellbeingDelete,
        fields: [
          { name: "date", type: "date", required: true },
          { name: "beneficiaries_reached", type: "number", min: 0 },
          { name: "support_type", type: "text", required: true, max: 100 },
          { name: "location", type: "text", max: 200 },
          { name: "notes", type: "text", max: 500 },
          ...auditedFields(users),
        ],
        indexes: ["CREATE INDEX idx_nutrition_date ON nutrition_activities (date)"],
      });
      app.save(nutrition);
    }

    // --- healthcare_activities (RESTRICTED) ---
    let healthcare;
    try {
      healthcare = app.findCollectionByNameOrId("healthcare_activities");
    } catch (_) {
      healthcare = new Collection({
        type: "base",
        name: "healthcare_activities",
        listRule: restrictedRule,
        viewRule: restrictedRule,
        createRule: restrictedRule,
        updateRule: restrictedRule,
        deleteRule: "@request.auth.role = 'admin' || @request.auth.role = 'executive'",
        fields: [
          { name: "date", type: "date", required: true },
          { name: "activity_type", type: "text", required: true, max: 100 },
          { name: "beneficiaries_reached", type: "number", min: 0 },
          { name: "referral_made", type: "bool" },
          {
            name: "follow_up_status",
            type: "select",
            maxSelect: 1,
            values: ["none", "pending", "completed"],
          },
          { name: "notes", type: "text", max: 500 },
          ...auditedFields(users),
        ],
        indexes: ["CREATE INDEX idx_healthcare_date ON healthcare_activities (date)"],
      });
      app.save(healthcare);
    }

    // --- girls_empowerment_sessions ---
    let girls;
    try {
      girls = app.findCollectionByNameOrId("girls_empowerment_sessions");
    } catch (_) {
      girls = new Collection({
        type: "base",
        name: "girls_empowerment_sessions",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: wellbeingWrite,
        updateRule: wellbeingWrite,
        deleteRule: wellbeingDelete,
        fields: [
          { name: "date", type: "date", required: true },
          { name: "topic", type: "text", required: true, max: 200 },
          { name: "participants", type: "number", min: 0 },
          { name: "attendance", type: "number", min: 0 },
          { name: "notes", type: "text", max: 500 },
          ...auditedFields(users),
        ],
        indexes: ["CREATE INDEX idx_girls_date ON girls_empowerment_sessions (date)"],
      });
      app.save(girls);
    }

    // --- performing_arts_sessions ---
    let arts;
    try {
      arts = app.findCollectionByNameOrId("performing_arts_sessions");
    } catch (_) {
      arts = new Collection({
        type: "base",
        name: "performing_arts_sessions",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: wellbeingWrite,
        updateRule: wellbeingWrite,
        deleteRule: wellbeingDelete,
        fields: [
          { name: "date", type: "date", required: true },
          {
            name: "session_type",
            type: "select",
            required: true,
            maxSelect: 1,
            values: ["training", "performance"],
          },
          { name: "topic", type: "text", max: 200 },
          { name: "participants", type: "number", min: 0 },
          { name: "notes", type: "text", max: 500 },
          ...auditedFields(users),
        ],
        indexes: ["CREATE INDEX idx_arts_date ON performing_arts_sessions (date)"],
      });
      app.save(arts);
    }

    // --- Seed sample activity data ---
    let admin = null;
    try {
      admin = app.findAuthRecordByEmail("users", "admin@dzikwatrust.org");
    } catch (_) {}

    const today = new Date();
    const iso = (d) => d.toISOString().slice(0, 10);
    const dayOffset = (n) => {
      const d = new Date(today);
      d.setDate(d.getDate() - n);
      return iso(d);
    };

    const seedCollection = (collection, rows) => {
      for (const row of rows) {
        const rec = new Record(collection);
        row.forEach(([field, value]) => rec.set(field, value));
        if (admin) rec.set("created_by", admin.id);
        app.save(rec);
      }
    };

    seedCollection(nutrition, [
      [["date", dayOffset(2)], ["beneficiaries_reached", 45], ["support_type", "School feeding"], ["location", "Dzivarasekwa 1 Primary"], ["notes", "Daily lunch programme"]],
      [["date", dayOffset(9)], ["beneficiaries_reached", 32], ["support_type", "Food parcel"], ["location", "Dzivarasekwa 4"], ["notes", "Monthly family parcels"]],
      [["date", dayOffset(20)], ["beneficiaries_reached", 50], ["support_type", "Supplementary feeding"], ["location", "Dzivarasekwa 2"], ["notes", "Nutrition boost for underweight children"]],
    ]);

    seedCollection(healthcare, [
      [["date", dayOffset(3)], ["activity_type", "Health screening"], ["beneficiaries_reached", 28], ["referral_made", true], ["follow_up_status", "pending"], ["notes", "Two children referred for dental care"]],
      [["date", dayOffset(12)], ["activity_type", "Psychosocial support"], ["beneficiaries_reached", 14], ["referral_made", false], ["follow_up_status", "none"], ["notes", "Group counselling session"]],
      [["date", dayOffset(25)], ["activity_type", "Immunisation follow-up"], ["beneficiaries_reached", 9], ["referral_made", true], ["follow_up_status", "completed"], ["notes", "Completed referral to clinic"]],
    ]);

    seedCollection(girls, [
      [["date", dayOffset(4)], ["topic", "Menstrual health & dignity"], ["participants", 22], ["attendance", 20], ["notes", "Distributed reusable pads"]],
      [["date", dayOffset(15)], ["topic", "Self-esteem & leadership"], ["participants", 22], ["attendance", 18], ["notes", "Guest speaker from local college"]],
    ]);

    seedCollection(arts, [
      [["date", dayOffset(5)], ["session_type", "training"], ["topic", "Drama improvisation"], ["participants", 16], ["notes", "Building toward termly showcase"]],
      [["date", dayOffset(18)], ["session_type", "performance"], ["topic", "Community talent showcase"], ["participants", 16], ["notes", "Performed for parents and community"]],
    ]);
  },
  (app) => {
    for (const name of [
      "nutrition_activities",
      "healthcare_activities",
      "girls_empowerment_sessions",
      "performing_arts_sessions",
    ]) {
      try {
        app.delete(app.findCollectionByNameOrId(name));
      } catch (e) {
        if (!e.message.includes("no rows in result set")) throw e;
      }
    }
  },
);
