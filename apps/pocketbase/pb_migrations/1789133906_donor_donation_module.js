/// <reference path="../pb_data/types.d.ts" />

// Donor & Donation module — donors (individual/corporate/foundation) and
// donation records (amount, date, designated programme, status). Powers a
// simple report view: totals by programme, by month, and by donor.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");

    // --- donors ---
    let donors;
    try {
      donors = app.findCollectionByNameOrId("donors");
    } catch (_) {
      donors = new Collection({
        type: "base",
        name: "donors",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'finance_staff' || @request.auth.role = 'programme_manager'",
        updateRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'finance_staff' || @request.auth.role = 'programme_manager'",
        deleteRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'finance_staff'",
        fields: [
          { name: "donor_name", type: "text", required: true, max: 200 },
          { name: "organisation", type: "text", max: 200 },
          { name: "contact_email", type: "email", max: 200 },
          { name: "contact_phone", type: "text", max: 100 },
          { name: "address", type: "text", max: 500 },
          {
            name: "donor_type",
            type: "select",
            required: true,
            maxSelect: 1,
            values: ["individual", "corporate", "foundation"],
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
          "CREATE INDEX idx_donors_type ON donors (donor_type)",
        ],
      });
      app.save(donors);
    }

    // --- donations ---
    let donations;
    try {
      donations = app.findCollectionByNameOrId("donations");
    } catch (_) {
      donations = new Collection({
        type: "base",
        name: "donations",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'finance_staff' || @request.auth.role = 'programme_manager'",
        updateRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'finance_staff' || @request.auth.role = 'programme_manager'",
        deleteRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive'",
        fields: [
          {
            name: "donor",
            type: "relation",
            required: true,
            maxSelect: 1,
            collectionId: donors.id,
            cascadeDelete: true,
          },
          { name: "amount", type: "number", required: true, min: 0 },
          { name: "currency", type: "text", max: 10 },
          { name: "date", type: "date", required: true },
          {
            name: "programme",
            type: "select",
            required: true,
            maxSelect: 1,
            values: ["education", "wellbeing", "edu4talent", "refosec", "unrestricted"],
          },
          {
            name: "status",
            type: "select",
            required: true,
            maxSelect: 1,
            values: ["received", "allocated", "reported"],
          },
          { name: "reference", type: "text", max: 100 },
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
          "CREATE INDEX idx_donations_donor ON donations (donor)",
          "CREATE INDEX idx_donations_date ON donations (date)",
          "CREATE INDEX idx_donations_programme ON donations (programme)",
        ],
      });
      app.save(donations);
    }

    // --- seed sample donors + donations ---
    let admin = null;
    try {
      admin = app.findAuthRecordByEmail("users", "admin@dzikwatrust.org");
    } catch (_) {}

    const seedDonors = [
      ["Sarah Whitfield", "Whitfield Family Trust", "sarah@whitfieldtrust.org", "+44 20 7946 0123", "London, United Kingdom", "individual", "Long-standing individual donor."],
      ["Moyo Holdings", "Moyo Holdings Pvt Ltd", "csr@moyoholdings.co.zw", "+263 24 270 1100", "Harare, Zimbabwe", "corporate", "Annual CSR partner."],
      ["Kuchenberg Foundation", "Kuchenberg Foundation", "grants@kuchenberg.org", "+49 30 1234 5678", "Berlin, Germany", "foundation", "Restricted grant-maker focused on education."],
      ["James & Anne Carter", "", "anne.carter@gmail.com", "+1 415 555 0182", "San Francisco, USA", "individual", "Monthly recurring donor."],
      ["Dzivarasekwa Diaspora Group", "", "info@dzdiaspora.org", "+27 11 442 8830", "Johannesburg, South Africa", "individual", "Diaspora collective contributions."],
    ];

    const createdDonors = [];
    for (const d of seedDonors) {
      const [name, org, email, phone, address, type, notes] = d;
      try {
        app.findFirstRecordByFilter("donors", "donor_name = '" + name.replace(/'/g, "''") + "'");
        continue;
      } catch (_) {}
      const rec = new Record(donors);
      rec.set("donor_name", name);
      rec.set("organisation", org);
      rec.set("contact_email", email);
      rec.set("contact_phone", phone);
      rec.set("address", address);
      rec.set("donor_type", type);
      rec.set("notes", notes);
      if (admin) {
        rec.set("created_by", admin.id);
        rec.set("updated_by", admin.id);
      }
      app.save(rec);
      createdDonors.push({ id: rec.id, name });
    }

    const donorByName = {};
    for (const d of createdDonors) donorByName[d.name] = d.id;

    const seedDonations = [
      ["Sarah Whitfield", 540, "USD", "2026-08-05", "education", "received", "INV-2026-081"],
      ["Sarah Whitfield", 540, "USD", "2026-07-05", "education", "allocated", "INV-2026-072"],
      ["Moyo Holdings", 5000, "USD", "2026-06-20", "edu4talent", "allocated", "MOYO-2026-H1"],
      ["Kuchenberg Foundation", 12000, "USD", "2026-05-10", "education", "reported", "KBF-GRANT-2026"],
      ["James & Anne Carter", 360, "USD", "2026-08-18", "wellbeing", "received", ""],
      ["James & Anne Carter", 360, "USD", "2026-07-18", "wellbeing", "allocated", ""],
      ["Dzivarasekwa Diaspora Group", 1800, "USD", "2026-06-30", "unrestricted", "received", "DDG-Q2"],
      ["Moyo Holdings", 2500, "USD", "2026-03-15", "refosec", "reported", "MOYO-REFOSEC"],
      ["Kuchenberg Foundation", 4000, "USD", "2026-02-01", "education", "reported", "KBF-EDU-Q1"],
      ["Sarah Whitfield", 540, "USD", "2026-06-05", "education", "reported", "INV-2026-063"],
    ];

    for (const don of seedDonations) {
      const [dname, amount, currency, date, programme, status, ref] = don;
      const donorId = donorByName[dname];
      if (!donorId) continue;
      const rec = new Record(donations);
      rec.set("donor", donorId);
      rec.set("amount", amount);
      rec.set("currency", currency);
      rec.set("date", date);
      rec.set("programme", programme);
      rec.set("status", status);
      rec.set("reference", ref);
      if (admin) {
        rec.set("created_by", admin.id);
        rec.set("updated_by", admin.id);
      }
      app.save(rec);
    }
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId("donations"));
    } catch (e) {
      if (!e.message.includes("no rows in result set")) throw e;
    }
    try {
      app.delete(app.findCollectionByNameOrId("donors"));
    } catch (e) {
      if (!e.message.includes("no rows in result set")) throw e;
    }
  },
);
