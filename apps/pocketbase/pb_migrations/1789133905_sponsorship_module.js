/// <reference path="../pb_data/types.d.ts" />

// Sponsorship module — sponsors (individuals/organisations funding a child's
// education and care), linked to one or more beneficiary records, plus a log
// of updates/communications sent to each sponsor.
migrate(
  (app) => {
    const beneficiaries = app.findCollectionByNameOrId("beneficiaries");
    const users = app.findCollectionByNameOrId("users");

    // --- sponsors ---
    let sponsors;
    try {
      sponsors = app.findCollectionByNameOrId("sponsors");
    } catch (_) {
      sponsors = new Collection({
        type: "base",
        name: "sponsors",
        // Shared organisational registry: every signed-in staff member can
        // read; Board is view-only; admin/programme_manager/executive delete.
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != '' && @request.auth.role != 'board'",
        updateRule: "@request.auth.id != '' && @request.auth.role != 'board'",
        deleteRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'programme_manager' || @request.auth.role = 'executive'",
        fields: [
          { name: "sponsor_name", type: "text", required: true, max: 200 },
          { name: "organisation", type: "text", max: 200 },
          { name: "contact_email", type: "email", max: 200 },
          { name: "contact_phone", type: "text", max: 100 },
          { name: "address", type: "text", max: 500 },
          { name: "start_date", type: "date" },
          {
            name: "status",
            type: "select",
            required: true,
            maxSelect: 1,
            values: ["active", "lapsed"],
          },
          {
            name: "beneficiaries",
            type: "relation",
            maxSelect: 50,
            collectionId: beneficiaries.id,
            cascadeDelete: false,
          },
          { name: "monthly_amount", type: "number", min: 0 },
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
          "CREATE INDEX idx_sponsors_status ON sponsors (status)",
        ],
      });
      app.save(sponsors);
    }

    // --- sponsor_communications ---
    let comms;
    try {
      comms = app.findCollectionByNameOrId("sponsor_communications");
    } catch (_) {
      comms = new Collection({
        type: "base",
        name: "sponsor_communications",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != '' && @request.auth.role != 'board'",
        updateRule: "@request.auth.id != '' && @request.auth.role != 'board'",
        deleteRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'programme_manager' || @request.auth.role = 'executive'",
        fields: [
          {
            name: "sponsor",
            type: "relation",
            required: true,
            maxSelect: 1,
            collectionId: sponsors.id,
            cascadeDelete: true,
          },
          { name: "date", type: "date", required: true },
          {
            name: "channel",
            type: "select",
            maxSelect: 1,
            values: ["email", "phone", "letter", "meeting", "report", "other"],
          },
          { name: "subject", type: "text", max: 200 },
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
          "CREATE INDEX idx_sponsor_comms_sponsor ON sponsor_communications (sponsor)",
          "CREATE INDEX idx_sponsor_comms_date ON sponsor_communications (date)",
        ],
      });
      app.save(comms);
    }

    // --- seed sample sponsors + communications ---
    const benRecords = app.findRecordsByFilter("beneficiaries", "id != ''");
    const byId = {};
    for (const b of benRecords) byId[b.get("beneficiary_id")] = b.id;

    const seedSponsors = [
      ["Sarah Whitfield", "Whitfield Family Trust", "sarah@whitfieldtrust.org", "+44 20 7946 0123", "London, United Kingdom", "2022-02-01", "active", ["DT-000001", "DT-000005"], 45, "Sponsors two children; receives termly photo updates."],
      ["Moyo Holdings", "Moyo Holdings Pvt Ltd", "csr@moyoholdings.co.zw", "+263 24 270 1100", "Harare, Zimbabwe", "2021-06-15", "active", ["DT-000002"], 120, "Corporate sponsor covering school fees and drama programme materials."],
      ["James & Anne Carter", "", "anne.carter@gmail.com", "+1 415 555 0182", "San Francisco, USA", "2023-01-20", "active", ["DT-000006"], 60, "Monthly contribution toward Kudakwashe's coaching and counselling."],
      ["Dzivarasekwa Diaspora Group", "", "info@dzdiaspora.org", "+27 11 442 8830", "Johannesburg, South Africa", "2020-09-10", "lapsed", ["DT-000004"], 80, "Sponsorship lapsed after beneficiary graduated in 2024; alumni mentorship ongoing."],
    ];

    let admin = null;
    try {
      admin = app.findAuthRecordByEmail("users", "admin@dzikwatrust.org");
    } catch (_) {}

    const createdSponsors = [];
    for (const s of seedSponsors) {
      const [name, org, email, phone, address, startDate, status, benIds, monthly, notes] = s;
      try {
        app.findFirstRecordByFilter("sponsors", "sponsor_name = '" + name.replace(/'/g, "''") + "'");
        continue;
      } catch (_) {}
      const rec = new Record(sponsors);
      rec.set("sponsor_name", name);
      rec.set("organisation", org);
      rec.set("contact_email", email);
      rec.set("contact_phone", phone);
      rec.set("address", address);
      rec.set("start_date", startDate);
      rec.set("status", status);
      rec.set("monthly_amount", monthly);
      rec.set("notes", notes);
      const linked = benIds.map((bid) => byId[bid]).filter(Boolean);
      if (linked.length) rec.set("beneficiaries", linked);
      if (admin) {
        rec.set("created_by", admin.id);
        rec.set("updated_by", admin.id);
      }
      app.save(rec);
      createdSponsors.push({ id: rec.id, name });
    }

    // communications for the seeded sponsors
    const seedComms = [
      ["Termly progress report sent", "report", "2026-08-30"],
      ["Thank-you call after donation", "phone", "2026-07-12"],
      ["Welcome letter and beneficiary profile", "letter", "2022-02-10"],
    ];
    for (const sp of createdSponsors) {
      for (const [subject, channel, date] of seedComms) {
        const rec = new Record(comms);
        rec.set("sponsor", sp.id);
        rec.set("date", date);
        rec.set("channel", channel);
        rec.set("subject", subject);
        rec.set("notes", "Logged automatically from the sponsorship module seed.");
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
      app.delete(app.findCollectionByNameOrId("sponsor_communications"));
    } catch (e) {
      if (!e.message.includes("no rows in result set")) throw e;
    }
    try {
      app.delete(app.findCollectionByNameOrId("sponsors"));
    } catch (e) {
      if (!e.message.includes("no rows in result set")) throw e;
    }
  },
);
