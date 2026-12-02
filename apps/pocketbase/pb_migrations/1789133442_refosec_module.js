/// <reference path="../pb_data/types.d.ts" />

// RefoSec module — environmental projects. NOT linked to individual
// beneficiaries: it tracks reforestation, sustainable agriculture and animal
// husbandry at the community / environmental level.
//   * reforestation_events — planting events with follow-up survival counts
//   * agriculture_projects  — sustainable crop projects
//   * livestock_records     — livestock holdings & maintenance activities
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");

    // Shared access rules — RefoSec staff + oversight roles may write.
    const refoWrite =
      "@request.auth.role = 'refosec_staff' || @request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'";
    const refoDelete =
      "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'";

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

    // --- reforestation_events ---
    let reforestation;
    try {
      reforestation = app.findCollectionByNameOrId("reforestation_events");
    } catch (_) {
      reforestation = new Collection({
        type: "base",
        name: "reforestation_events",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: refoWrite,
        updateRule: refoWrite,
        deleteRule: refoDelete,
        fields: [
          { name: "date", type: "date", required: true },
          { name: "location", type: "text", required: true, max: 200 },
          { name: "trees_planted", type: "number", min: 0 },
          { name: "species", type: "text", max: 300 },
          { name: "participants", type: "number", min: 0 },
          { name: "follow_up_date", type: "date" },
          { name: "trees_surviving", type: "number", min: 0 },
          { name: "notes", type: "text", max: 500 },
          ...auditedFields(users),
        ],
        indexes: [
          "CREATE INDEX idx_reforestation_date ON reforestation_events (date)",
        ],
      });
      app.save(reforestation);
    }

    // --- agriculture_projects ---
    let agriculture;
    try {
      agriculture = app.findCollectionByNameOrId("agriculture_projects");
    } catch (_) {
      agriculture = new Collection({
        type: "base",
        name: "agriculture_projects",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: refoWrite,
        updateRule: refoWrite,
        deleteRule: refoDelete,
        fields: [
          { name: "date", type: "date", required: true },
          { name: "location", type: "text", required: true, max: 200 },
          { name: "crops", type: "text", max: 300 },
          { name: "participants", type: "number", min: 0 },
          { name: "training_provided", type: "text", max: 500 },
          { name: "harvest_amount", type: "text", max: 200 },
          { name: "resources_used", type: "text", max: 500 },
          {
            name: "status",
            type: "select",
            maxSelect: 1,
            values: ["active", "completed"],
          },
          { name: "notes", type: "text", max: 500 },
          ...auditedFields(users),
        ],
        indexes: [
          "CREATE INDEX idx_agriculture_date ON agriculture_projects (date)",
        ],
      });
      app.save(agriculture);
    }

    // --- livestock_records ---
    let livestock;
    try {
      livestock = app.findCollectionByNameOrId("livestock_records");
    } catch (_) {
      livestock = new Collection({
        type: "base",
        name: "livestock_records",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: refoWrite,
        updateRule: refoWrite,
        deleteRule: refoDelete,
        fields: [
          { name: "date", type: "date", required: true },
          { name: "livestock_type", type: "text", required: true, max: 100 },
          { name: "count", type: "number", min: 0 },
          { name: "location", type: "text", max: 200 },
          { name: "activity", type: "text", max: 300 },
          { name: "beneficiaries_involved", type: "number", min: 0 },
          { name: "notes", type: "text", max: 500 },
          ...auditedFields(users),
        ],
        indexes: [
          "CREATE INDEX idx_livestock_date ON livestock_records (date)",
        ],
      });
      app.save(livestock);
    }

    // --- Seed sample data ---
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
    const dayAhead = (n) => {
      const d = new Date(today);
      d.setDate(d.getDate() + n);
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

    seedCollection(reforestation, [
      [["date", dayOffset(35)], ["location", "Dzivarasekwa 2 catchment"], ["trees_planted", 120], ["species", "Msasa, Mutowa, Acacia"], ["participants", 28], ["follow_up_date", dayOffset(5)], ["trees_surviving", 96], ["notes", "Community planting day; survival check due."]],
      [["date", dayOffset(80)], ["location", "Gomo reDzivarasekwa slope"], ["trees_planted", 60], ["species", "Eucalyptus, Acacia"], ["participants", 15], ["follow_up_date", dayOffset(20)], ["trees_surviving", 41], ["notes", "Erosion control belt."]],
      [["date", dayOffset(10)], ["location", "School grounds — Dzivarasekwa 1 Primary"], ["trees_planted", 40], ["species", "Fruit trees (mango, guava)"], ["participants", 22], ["follow_up_date", dayAhead(50)], ["trees_surviving", 0], ["notes", "Newly planted; follow-up pending."]],
    ]);

    seedCollection(agriculture, [
      [["date", dayOffset(50)], ["location", "Community garden, Dzivarasekwa 4"], ["crops", "Tomatoes, onions, leafy greens"], ["participants", 18], ["training_provided", "Conservation farming basics"], ["harvest_amount", "120 kg tomatoes"], ["resources_used", "Seedlings, compost, drip irrigation kit"], ["status", "active"], ["notes", "Weekly harvest supplies school feeding."]],
      [["date", dayOffset(120)], ["location", "Plot 12, Dzivarasekwa 3"], ["crops", "Maize, groundnuts"], ["participants", 12], ["training_provided", "Crop rotation & mulching"], ["harvest_amount", "8 bags maize"], ["resources_used", "Seed, organic fertilizer"], ["status", "completed"], ["notes", "Harvested last season."]],
    ]);

    seedCollection(livestock, [
      [["date", dayOffset(7)], ["livestock_type", "Goats"], ["count", 14], ["location", "Dzivarasekwa 4 pen"], ["activity", "Vaccination & deworming"], ["beneficiaries_involved", 9], ["notes", "Routine health check completed."]],
      [["date", dayOffset(45)], ["livestock_type", "Roadrunner chickens"], ["count", 60], ["location", "Community coop, Dzivarasekwa 2"], ["activity", "Feeding & housing maintenance"], ["beneficiaries_involved", 15], ["notes", "Egg production steady."]],
    ]);
  },
  (app) => {
    for (const name of [
      "reforestation_events",
      "agriculture_projects",
      "livestock_records",
    ]) {
      try {
        app.delete(app.findCollectionByNameOrId(name));
      } catch (e) {
        if (!e.message.includes("no rows in result set")) throw e;
      }
    }
  },
);
