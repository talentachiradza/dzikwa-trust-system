/// <reference path="../pb_data/types.d.ts" />

// Data-integrity audit — make beneficiary date_of_birth required so a child
// cannot be enrolled without a recorded date of birth (the field drives age
// grouping, age-based filters and safeguarding reporting). All existing
// seeded records already carry a DOB, so no backfill is needed. Existing
// records with an empty DOB (if any were created at runtime) remain readable
// but cannot be saved again until a DOB is supplied.
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId("beneficiaries");
    const dob = collection.fields.getByName("date_of_birth");
    if (dob) {
      dob.required = true;
      app.save(collection);
    }
  },
  (app) => {
    const collection = app.findCollectionByNameOrId("beneficiaries");
    const dob = collection.fields.getByName("date_of_birth");
    if (dob) {
      dob.required = false;
      app.save(collection);
    }
  },
);
