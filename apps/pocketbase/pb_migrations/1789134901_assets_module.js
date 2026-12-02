/// <reference path="../pb_data/types.d.ts" />

// Asset Management module — tracks organisational assets (equipment,
// furniture, vehicles, IT devices, buildings) with location, responsible
// staff member, condition, purchase date and last maintenance date.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");

    let assets;
    try {
      assets = app.findCollectionByNameOrId("assets");
    } catch (_) {
      assets = new Collection({
        type: "base",
        name: "assets",
        // Shared asset register — every signed-in staff member can browse;
        // oversight roles record / update; admin & executive delete.
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'",
        updateRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'",
        deleteRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive'",
        fields: [
          { name: "asset_name", type: "text", required: true, max: 200 },
          {
            name: "category",
            type: "select",
            required: true,
            maxSelect: 1,
            values: [
              "equipment",
              "furniture",
              "vehicle",
              "it_device",
              "building",
              "other",
            ],
          },
          { name: "location", type: "text", max: 200 },
          {
            name: "responsible_staff",
            type: "relation",
            maxSelect: 1,
            collectionId: users.id,
            cascadeDelete: false,
          },
          {
            name: "condition",
            type: "select",
            maxSelect: 1,
            values: ["new", "good", "fair", "poor", "damaged"],
          },
          { name: "purchase_date", type: "date" },
          { name: "last_maintenance_date", type: "date" },
          { name: "serial_number", type: "text", max: 100 },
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
          "CREATE INDEX idx_assets_category ON assets (category)",
          "CREATE INDEX idx_assets_condition ON assets (condition)",
        ],
      });
      app.save(assets);
    }

    // --- Seed sample assets ---
    let admin = null;
    try {
      admin = app.findAuthRecordByEmail("users", "admin@dzikwatrust.org");
    } catch (_) {}

    // Resolve a seeded staff member for responsible_staff demo.
    let staffId = admin ? admin.id : "";
    try {
      const s = app.findAuthRecordByEmail("users", "tariro@dzikwatrust.org");
      if (s) staffId = s.id;
    } catch (_) {}

    const today = new Date();
    const iso = (d) => d.toISOString().slice(0, 10);
    const dayOffset = (n) => {
      const d = new Date(today);
      d.setDate(d.getDate() - n);
      return iso(d);
    };
    const yearsAgo = (y) => {
      const d = new Date(today);
      d.setFullYear(d.getFullYear() - y);
      return iso(d);
    };

    const seeds = [
      ["Toyota Hilux — Field Vehicle", "vehicle", "Dzivarasekwa 1 office", staffId, "good", yearsAgo(3), dayOffset(20), "ACV-2401", "Serviced every 5,000 km; last service 20 days ago."],
      ["Dell Desktop PC (Reception)", "it_device", "Dzivarasekwa 1 office — reception", staffId, "fair", yearsAgo(5), dayOffset(60), "Dell-OP-790-12", "Due for RAM upgrade."],
      ["HP LaserJet Printer", "it_device", "Dzivarasekwa 1 office", staffId, "good", yearsAgo(2), dayOffset(10), "HP-LJ-M404-07", "Toner replaced last month."],
      ["Office Desks (x12)", "furniture", "Dzivarasekwa 1 office", staffId, "good", yearsAgo(4), "", "", "Steel-frame desks in the open-plan workspace."],
      ["Projector — Epson EB-X51", "equipment", "Dzivarasekwa 1 training room", staffId, "fair", yearsAgo(4), dayOffset(120), "EPSON-EBX51-03", "Lamp dimming; schedule replacement."],
      ["Dzivarasekwa 1 Community Centre", "building", "Dzivarasekwa 1", staffId, "good", yearsAgo(12), dayOffset(45), "", "Roof inspected during last maintenance."],
      ["Laptops (x8) — Field Staff", "it_device", "Field kit store", staffId, "fair", yearsAgo(3), dayOffset(75), "LEN-T490-BATCH", "Assigned to education & wellbeing field staff."],
      ["First Aid Kit — Mobile", "equipment", "Field vehicle", staffId, "new", dayOffset(30), "", "FAK-MOB-01", "Restocked this month."],
    ];

    for (const s of seeds) {
      const [name, category, location, resp, condition, purchase, maintenance, serial, notes] = s;
      try {
        app.findFirstRecordByFilter("assets", "asset_name = '" + name.replace(/'/g, "''") + "'");
        continue;
      } catch (_) {}
      const rec = new Record(assets);
      rec.set("asset_name", name);
      rec.set("category", category);
      rec.set("location", location);
      rec.set("responsible_staff", resp || null);
      rec.set("condition", condition);
      rec.set("purchase_date", purchase || null);
      rec.set("last_maintenance_date", maintenance || null);
      rec.set("serial_number", serial);
      rec.set("notes", notes);
      if (admin) rec.set("created_by", admin.id);
      app.save(rec);
    }
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId("assets"));
    } catch (e) {
      if (!e.message.includes("no rows in result set")) throw e;
    }
  },
);
