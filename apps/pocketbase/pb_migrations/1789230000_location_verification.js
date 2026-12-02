/// <reference path="../pb_data/types.d.ts" />

// Location verification for the Time & Attendance clock-in/out.
//
//  - New `approved_locations` collection (admin-managed): a named GPS point
//    with an allowed radius in metres. Supports temporary locations that are
//    only valid inside a date range (e.g. a one-off event at another venue).
//  - `users` gains `approved_locations` (multi-relation) and `field_exempt`
//    (bool). Both are privileged / admin-managed and locked on self-update.
//  - `attendance_clock` gains `location_lat`, `location_lng`,
//    `location_accuracy`, `location_status` (verified | field_exempt) and
//    `matched_location` (relation). The updateRule blocks a non-admin from
//    setting `location_status` / `matched_location` directly — only the
//    server hook writes those.
//  - Seeds "Dzikwa Trust Activity Centre" (-17.803627, 30.9283271, 150m).
//  - Marks every existing refosec_staff user field_exempt = true (field
//    staff work at changing outdoor sites with no fixed GPS point).

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");

    // ---- approved_locations ---------------------------------------------
    let locations;
    try {
      locations = app.findCollectionByNameOrId("approved_locations");
    } catch (_) {
      locations = new Collection({
        type: "base",
        name: "approved_locations",
        // Admin + Executive can view; only Admin can create/edit/delete.
        listRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive'",
        viewRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive'",
        createRule: "@request.auth.role = 'admin'",
        updateRule: "@request.auth.role = 'admin'",
        deleteRule: "@request.auth.role = 'admin'",
        fields: [
          { name: "name", type: "text", required: true, max: 200 },
          { name: "latitude", type: "number", required: true },
          { name: "longitude", type: "number", required: true },
          {
            name: "radius_meters",
            type: "number",
            required: true,
            min: 1,
          },
          { name: "temporary", type: "bool" },
          { name: "valid_from", type: "date" },
          { name: "valid_to", type: "date" },
          { name: "notes", type: "text", max: 500 },
          {
            name: "created_by",
            type: "relation",
            maxSelect: 1,
            collectionId: users.id,
          },
          {
            name: "updated_by",
            type: "relation",
            maxSelect: 1,
            collectionId: users.id,
          },
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
      });
      app.save(locations);
    }

    // ---- users: approved_locations + field_exempt (privileged) ----------
    if (!users.fields.getByName("approved_locations")) {
      users.fields.add(
        new RelationField({
          name: "approved_locations",
          maxSelect: 50,
          collectionId: locations.id,
        }),
      );
    }
    if (!users.fields.getByName("field_exempt")) {
      users.fields.add(new BoolField({ name: "field_exempt" }));
    }
    // Lock both privileged fields on self-update (admin can still change them).
    users.updateRule =
      "(id = @request.auth.id && @request.body.role:changed = false && @request.body.approved_locations:changed = false && @request.body.field_exempt:changed = false) || @request.auth.role = 'admin'";
    app.save(users);

    // ---- attendance_clock: location fields + hardened updateRule --------
    const clock = app.findCollectionByNameOrId("attendance_clock");

    if (!clock.fields.getByName("location_lat")) {
      clock.fields.add(new NumberField({ name: "location_lat" }));
    }
    if (!clock.fields.getByName("location_lng")) {
      clock.fields.add(new NumberField({ name: "location_lng" }));
    }
    if (!clock.fields.getByName("location_accuracy")) {
      clock.fields.add(new NumberField({ name: "location_accuracy" }));
    }
    if (!clock.fields.getByName("location_status")) {
      clock.fields.add(
        new SelectField({
          name: "location_status",
          maxSelect: 1,
          values: ["verified", "field_exempt"],
        }),
      );
    }
    if (!clock.fields.getByName("matched_location")) {
      clock.fields.add(
        new RelationField({
          name: "matched_location",
          maxSelect: 1,
          collectionId: locations.id,
        }),
      );
    }

    // Non-admin owner may only clock out (change clock_out / hours / notes /
    // updated_by / location_lat / location_lng / location_accuracy). They may
    // NOT set location_status or matched_location — only the server hook does.
    clock.updateRule =
      "@request.auth.id != '' && (" +
      "(@request.auth.id = staff && locked = false && " +
      "@request.body.clock_in:changed = false && @request.body.date:changed = false && " +
      "@request.body.is_late:changed = false && @request.body.status:changed = false && " +
      "@request.body.locked:changed = false && @request.body.staff:changed = false && " +
      "@request.body.override_log:changed = false && " +
      "@request.body.location_status:changed = false && " +
      "@request.body.matched_location:changed = false) || " +
      "@request.auth.role = 'admin'" +
      ")";
    app.save(clock);

    // ---- Seed the main centre -------------------------------------------
    let centre = null;
    try {
      centre = app.findRecordsByFilter(
        "approved_locations",
        "name = 'Dzikwa Trust Activity Centre'",
      );
    } catch (_) {
      centre = [];
    }
    if (!centre || centre.length === 0) {
      const row = new Record(locations);
      row.set("name", "Dzikwa Trust Activity Centre");
      row.set("latitude", -17.803627);
      row.set("longitude", 30.9283271);
      row.set("radius_meters", 150);
      row.set("temporary", false);
      row.set("notes", "3147 Rujeko St, Dzivarasekwa, Harare");
      app.save(row);
    }

    // ---- Mark existing refosec_staff as field_exempt --------------------
    let refosec = [];
    try {
      refosec = app.findRecordsByFilter("users", "role = 'refosec_staff'");
    } catch (_) {
      refosec = [];
    }
    for (const u of refosec) {
      if (!u.get("field_exempt")) {
        u.set("field_exempt", true);
        app.save(u);
      }
    }
  },
  (app) => {
    // Best-effort revert.
    try {
      const users = app.findCollectionByNameOrId("users");
      users.fields.removeByName("approved_locations");
      users.fields.removeByName("field_exempt");
      users.updateRule =
        "(id = @request.auth.id && @request.body.role:changed = false) || @request.auth.role = 'admin'";
      app.save(users);
    } catch (e) {
      if (!String(e).includes("no rows")) throw e;
    }
    try {
      const clock = app.findCollectionByNameOrId("attendance_clock");
      clock.fields.removeByName("location_lat");
      clock.fields.removeByName("location_lng");
      clock.fields.removeByName("location_accuracy");
      clock.fields.removeByName("location_status");
      clock.fields.removeByName("matched_location");
      app.save(clock);
    } catch (e) {
      if (!String(e).includes("no rows")) throw e;
    }
    try {
      const loc = app.findCollectionByNameOrId("approved_locations");
      app.delete(loc);
    } catch (e) {
      if (!String(e).includes("no rows")) throw e;
    }
  },
);
