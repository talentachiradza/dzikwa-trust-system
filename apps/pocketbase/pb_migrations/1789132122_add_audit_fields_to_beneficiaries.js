/// <reference path="../pb_data/types.d.ts" />

// Audit trail: every beneficiary record tracks who created it and who last
// edited it, alongside the existing created/updated timestamps. This is
// required for donor and board accountability reporting. The values are
// stamped automatically by pb_hooks/audit_trail.pb.js on every create/update
// from the authenticated staff member's id.
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId("beneficiaries");
    const users = app.findCollectionByNameOrId("users");

    if (!collection.fields.getByName("created_by")) {
      collection.fields.add(
        new RelationField({
          name: "created_by",
          required: false,
          maxSelect: 1,
          collectionId: users.id,
          cascadeDelete: false,
        }),
      );
    }
    if (!collection.fields.getByName("updated_by")) {
      collection.fields.add(
        new RelationField({
          name: "updated_by",
          required: false,
          maxSelect: 1,
          collectionId: users.id,
          cascadeDelete: false,
        }),
      );
    }
    app.save(collection);

    // Backfill the audit fields on the seeded records so they are not blank.
    // Hooks do not fire during migrations, so assign the admin account here.
    let admin = null;
    try {
      admin = app.findAuthRecordByEmail("users", "admin@dzikwatrust.org");
    } catch (_) {}

    if (admin) {
      const records = app.findRecordsByFilter("beneficiaries", "id != ''");
      for (const r of records) {
        let changed = false;
        if (!r.get("created_by")) {
          r.set("created_by", admin.id);
          changed = true;
        }
        if (!r.get("updated_by")) {
          r.set("updated_by", admin.id);
          changed = true;
        }
        if (changed) app.save(r);
      }
    }
  },
  (app) => {
    const collection = app.findCollectionByNameOrId("beneficiaries");
    collection.fields.removeByName("created_by");
    collection.fields.removeByName("updated_by");
    app.save(collection);
  },
);
