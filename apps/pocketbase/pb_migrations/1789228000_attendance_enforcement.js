/// <reference path="../pb_data/types.d.ts" />

// Attendance enforcement pass:
//  - attendance_clock gains an explicit `status` (present/late/absent/on_leave),
//    a `locked` flag (day closed by the auto absent-detection job), and an
//    `override_log` json trail for admin overrides.
//  - `clock_in` is no longer required so auto-generated "Absent" / "On leave"
//    rows (which have no clock-in) can be stored.
//  - updateRule hardened: only the owner may update, only to clock out, and
//    only while the day is unlocked. Only Admin may edit recorded times or
//    override a locked day. Executive keeps read access but can no longer
//    mutate attendance records.
//  - attendance_settings gains `absence_cutoff_time` (default 18:00) and
//    `working_days` (default Mon–Fri) for the automated absent-detection job.

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");

    // ---- attendance_clock: add fields + harden rules ---------------------
    const clock = app.findCollectionByNameOrId("attendance_clock");

    // clock_in no longer required (absent/on-leave rows have no clock-in).
    const clockIn = clock.fields.getByName("clock_in");
    if (clockIn) clockIn.required = false;

    if (!clock.fields.getByName("status")) {
      clock.fields.add(
        new SelectField({
          name: "status",
          required: true,
          maxSelect: 1,
          values: ["present", "late", "absent", "on_leave"],
        }),
      );
    }

    if (!clock.fields.getByName("locked")) {
      clock.fields.add(new BoolField({ name: "locked" }));
    }

    if (!clock.fields.getByName("override_log")) {
      clock.fields.add(new JSONField({ name: "override_log", maxSize: 200000 }));
    }

    // Harden rules.
    // create: only self (defence in depth; the server hook also enforces this).
    clock.createRule = "@request.auth.id != '' && @request.auth.id = @request.body.staff";
    // update: owner may only clock out (change clock_out/hours_worked/notes/
    // updated_by) and only while unlocked. Only Admin may edit recorded times
    // or override a locked day. Executive is intentionally NOT a writer here.
    clock.updateRule =
      "@request.auth.id != '' && (" +
      "(@request.auth.id = staff && locked = false && " +
      "@request.body.clock_in:changed = false && @request.body.date:changed = false && " +
      "@request.body.is_late:changed = false && @request.body.status:changed = false && " +
      "@request.body.locked:changed = false && @request.body.staff:changed = false && " +
      "@request.body.override_log:changed = false) || " +
      "@request.auth.role = 'admin'" +
      ")";
    // delete stays admin/exec oversight.
    clock.deleteRule = "@request.auth.role = 'admin' || @request.auth.role = 'executive'";

    app.save(clock);

    // Backfill existing clock rows with a status + locked=false so the new
    // required `status` field is populated for every row.
    let existing = [];
    try {
      existing = app.findRecordsByFilter("attendance_clock", "id != ''");
    } catch (_) {
      existing = [];
    }
    for (const r of existing) {
      if (!r.get("status")) {
        r.set("status", r.get("is_late") ? "late" : "present");
      }
      if (r.get("locked") === null || r.get("locked") === undefined || r.get("locked") === "") {
        r.set("locked", false);
      }
      app.save(r);
    }

    // ---- attendance_settings: cutoff time + working days -----------------
    const settings = app.findCollectionByNameOrId("attendance_settings");

    if (!settings.fields.getByName("absence_cutoff_time")) {
      settings.fields.add(
        new TextField({ name: "absence_cutoff_time", required: true, max: 5 }),
      );
    }

    if (!settings.fields.getByName("working_days")) {
      settings.fields.add(
        new SelectField({
          name: "working_days",
          required: true,
          maxSelect: 7,
          values: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
        }),
      );
    }

    app.save(settings);

    // Backfill the single seeded settings row with defaults for the new fields.
    let settingsRows = [];
    try {
      settingsRows = app.findRecordsByFilter("attendance_settings", "id != ''");
    } catch (_) {
      settingsRows = [];
    }
    for (const s of settingsRows) {
      if (!s.get("absence_cutoff_time")) s.set("absence_cutoff_time", "18:00");
      const wd = s.get("working_days");
      const hasWd = wd && (typeof wd.slice === "function" ? wd.slice().length > 0 : false);
      if (!hasWd) s.set("working_days", ["mon", "tue", "wed", "thu", "fri"]);
      app.save(s);
    }
  },
  (app) => {
    // Best-effort revert.
    try {
      const clock = app.findCollectionByNameOrId("attendance_clock");
      const ci = clock.fields.getByName("clock_in");
      if (ci) ci.required = true;
      clock.fields.removeByName("status");
      clock.fields.removeByName("locked");
      clock.fields.removeByName("override_log");
      clock.updateRule =
        "@request.auth.id != '' && (@request.auth.id = staff || @request.auth.role = 'admin' || @request.auth.role = 'executive')";
      app.save(clock);
    } catch (e) {
      if (!String(e).includes("no rows")) throw e;
    }
    try {
      const settings = app.findCollectionByNameOrId("attendance_settings");
      settings.fields.removeByName("absence_cutoff_time");
      settings.fields.removeByName("working_days");
      app.save(settings);
    } catch (e) {
      if (!String(e).includes("no rows")) throw e;
    }
  },
);
