/// <reference path="../pb_data/types.d.ts" />

// Monitoring & Evaluation (M&E) module.
//   * indicators — one indicator per programme with a target value, reporting
//     period, and a `data_source` key that tells the frontend how to compute
//     the actual automatically from data already logged in other modules
//     (attendance, reforestation survival, nutrition reach, etc.). A manual
//     actual field is provided for indicators that cannot be auto-computed.
//   * results_chains — per-programme manual text for the Input and Impact
//     steps of the Input → Activity → Output → Outcome → Impact chain; the
//     middle steps are computed from real module data in the frontend.
//
// Indicators are readable by all signed-in staff (programme staff see their
// own programme's indicators, read-only); only M&E Staff, Admin and Executive
// Management may create or edit them.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");

    const meManage =
      "@request.auth.role = 'me_staff' || @request.auth.role = 'admin' || @request.auth.role = 'executive'";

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

    // --- indicators ---
    let indicators;
    try {
      indicators = app.findCollectionByNameOrId("indicators");
    } catch (_) {
      indicators = new Collection({
        type: "base",
        name: "indicators",
        // All signed-in staff can view indicators (programme staff read-only).
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: meManage,
        updateRule: meManage,
        deleteRule: meManage,
        fields: [
          {
            name: "programme",
            type: "select",
            required: true,
            maxSelect: 1,
            values: ["education", "wellbeing", "edu4talent", "refosec"],
          },
          { name: "name", type: "text", required: true, max: 200 },
          { name: "description", type: "text", max: 500 },
          { name: "target_value", type: "number", min: 0 },
          { name: "unit", type: "text", max: 50 },
          {
            name: "data_source",
            type: "select",
            required: true,
            maxSelect: 1,
            values: [
              "attendance_present_count",
              "attendance_rate",
              "trees_planted",
              "trees_surviving",
              "nutrition_reached",
              "placements_count",
              "mentoring_sessions_count",
              "training_completed_count",
              "healthcare_activities_count",
              "academic_improved_count",
              "manual",
            ],
          },
          { name: "manual_actual", type: "number", min: 0 },
          { name: "period_start", type: "date" },
          { name: "period_end", type: "date" },
          { name: "period_label", type: "text", max: 50 },
          ...auditedFields(users),
        ],
        indexes: [
          "CREATE INDEX idx_indicators_programme ON indicators (programme)",
        ],
      });
      app.save(indicators);
    }

    // --- results_chains ---
    let chains;
    try {
      chains = app.findCollectionByNameOrId("results_chains");
    } catch (_) {
      chains = new Collection({
        type: "base",
        name: "results_chains",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: meManage,
        updateRule: meManage,
        deleteRule: meManage,
        fields: [
          {
            name: "programme",
            type: "select",
            required: true,
            maxSelect: 1,
            values: ["education", "wellbeing", "edu4talent", "refosec"],
          },
          { name: "period_label", type: "text", max: 50 },
          { name: "input_description", type: "text", max: 1000 },
          { name: "impact_text", type: "text", max: 1000 },
          ...auditedFields(users),
        ],
        indexes: [
          "CREATE INDEX idx_results_chains_programme ON results_chains (programme)",
        ],
      });
      app.save(chains);
    }

    // --- seed sample indicators + results chains ---
    let admin = null;
    try {
      admin = app.findAuthRecordByEmail("users", "admin@dzikwatrust.org");
    } catch (_) {}

    const year = new Date().getFullYear();
    const seedIndicators = [
      ["education", "Students with improved academic performance", "Beneficiaries whose latest term score improved on the previous term.", 5, "students", "academic_improved_count", `${year}-01-01`, `${year}-12-31`, `${year}`],
      ["education", "Attendance rate", "Share of attendance marks recorded as present this period.", 85, "%", "attendance_rate", `${year}-01-01`, `${year}-12-31`, `${year}`],
      ["wellbeing", "Beneficiaries receiving nutrition support", "Total children reached by nutrition activities this period.", 120, "children", "nutrition_reached", `${year}-01-01`, `${year}-12-31`, `${year}`],
      ["edu4talent", "Talent placements into opportunities", "Beneficiaries placed or completed an internship, employment or entrepreneurship opportunity.", 8, "placements", "placements_count", `${year}-01-01`, `${year}-12-31`, `${year}`],
      ["refosec", "Trees surviving 6 months after planting", "Trees recorded as surviving at follow-up across all reforestation events.", 150, "trees", "trees_surviving", `${year}-01-01`, `${year}-12-31`, `${year}`],
      ["refosec", "Trees planted", "Total trees planted across all reforestation events this period.", 200, "trees", "trees_planted", `${year}-01-01`, `${year}-12-31`, `${year}`],
    ];

    for (const s of seedIndicators) {
      const [programme, name, desc, target, unit, source, pstart, pend, plabel] = s;
      try {
        app.findFirstRecordByFilter(
          "indicators",
          "programme = '" + programme + "' && name = '" + name.replace(/'/g, "''") + "'",
        );
        continue;
      } catch (_) {}
      const rec = new Record(indicators);
      rec.set("programme", programme);
      rec.set("name", name);
      rec.set("description", desc);
      rec.set("target_value", target);
      rec.set("unit", unit);
      rec.set("data_source", source);
      rec.set("period_start", pstart);
      rec.set("period_end", pend);
      rec.set("period_label", plabel);
      if (admin) {
        rec.set("created_by", admin.id);
        rec.set("updated_by", admin.id);
      }
      app.save(rec);
    }

    const seedChains = [
      ["education", `${year}`, "School fees, learning materials, ICT lab and learning-support staff.", "More children complete the school year on track and progress to the next grade with improved confidence and learning outcomes."],
      ["wellbeing", `${year}`, "Food parcels, school feeding, healthcare screenings and psychosocial support sessions.", "Improved nutrition, health and emotional wellbeing for vulnerable children and their households."],
      ["edu4talent", `${year}`, "Volunteer coaches, mentoring sessions, training courses and partner opportunities.", "Young people turn talent and mentorship into tangible placements, income and entrepreneurial activity."],
      ["refosec", `${year}`, "Indigenous seedlings, tools, conservation-farming training and community labour.", "Restored tree cover, stronger household food security and a more resilient Dzivarasekwa environment."],
    ];

    for (const s of seedChains) {
      const [programme, plabel, input, impact] = s;
      try {
        app.findFirstRecordByFilter(
          "results_chains",
          "programme = '" + programme + "'",
        );
        continue;
      } catch (_) {}
      const rec = new Record(chains);
      rec.set("programme", programme);
      rec.set("period_label", plabel);
      rec.set("input_description", input);
      rec.set("impact_text", impact);
      if (admin) {
        rec.set("created_by", admin.id);
        rec.set("updated_by", admin.id);
      }
      app.save(rec);
    }
  },
  (app) => {
    for (const name of ["results_chains", "indicators"]) {
      try {
        app.delete(app.findCollectionByNameOrId(name));
      } catch (e) {
        if (!e.message.includes("no rows in result set")) throw e;
      }
    }
  },
);
