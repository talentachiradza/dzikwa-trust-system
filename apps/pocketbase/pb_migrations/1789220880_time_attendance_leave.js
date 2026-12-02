/// <reference path="../pb_data/types.d.ts" />

// Time & Attendance (clock in/out) + Leave Management module.
// Links to the existing `users` auth collection — no new staff profiles.

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");

    // ---- attendance_clock: one row per staff per day ---------------------
    let clock;
    try {
      clock = app.findCollectionByNameOrId("attendance_clock");
    } catch (_) {
      clock = new Collection({
        type: "base",
        name: "attendance_clock",
        // Owner (the staff member) can read their own rows; admin/exec can
        // read everyone's. Creates are scoped to self via @request.body.staff.
        listRule:
          "@request.auth.id != '' && (@request.auth.id = staff || @request.auth.role = 'admin' || @request.auth.role = 'executive')",
        viewRule:
          "@request.auth.id != '' && (@request.auth.id = staff || @request.auth.role = 'admin' || @request.auth.role = 'executive')",
        createRule: "@request.auth.id != '' && @request.auth.id = @request.body.staff",
        updateRule:
          "@request.auth.id != '' && (@request.auth.id = staff || @request.auth.role = 'admin' || @request.auth.role = 'executive')",
        deleteRule: "@request.auth.role = 'admin' || @request.auth.role = 'executive'",
        fields: [
          {
            name: "staff",
            type: "relation",
            required: true,
            maxSelect: 1,
            collectionId: users.id,
            cascadeDelete: true,
          },
          { name: "date", type: "date", required: true },
          { name: "clock_in", type: "date", required: true },
          { name: "clock_out", type: "date" },
          { name: "hours_worked", type: "number" },
          { name: "is_late", type: "bool" },
          { name: "notes", type: "text", max: 500 },
          { name: "created_by", type: "relation", maxSelect: 1, collectionId: users.id },
          { name: "updated_by", type: "relation", maxSelect: 1, collectionId: users.id },
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
        indexes: [
          "CREATE UNIQUE INDEX idx_attclock_staff_date ON attendance_clock (staff, date)",
          "CREATE INDEX idx_attclock_date ON attendance_clock (date)",
        ],
      });
      app.save(clock);
    }

    // ---- leave_requests --------------------------------------------------
    let leave;
    try {
      leave = app.findCollectionByNameOrId("leave_requests");
    } catch (_) {
      leave = new Collection({
        type: "base",
        name: "leave_requests",
        listRule:
          "@request.auth.id != '' && (@request.auth.id = staff || @request.auth.role = 'admin' || @request.auth.role = 'executive')",
        viewRule:
          "@request.auth.id != '' && (@request.auth.id = staff || @request.auth.role = 'admin' || @request.auth.role = 'executive')",
        createRule: "@request.auth.id != '' && @request.auth.id = @request.body.staff",
        updateRule:
          "@request.auth.id != '' && (@request.auth.id = staff || @request.auth.role = 'admin' || @request.auth.role = 'executive')",
        deleteRule: "@request.auth.role = 'admin' || @request.auth.role = 'executive'",
        fields: [
          {
            name: "staff",
            type: "relation",
            required: true,
            maxSelect: 1,
            collectionId: users.id,
            cascadeDelete: true,
          },
          {
            name: "leave_type",
            type: "select",
            required: true,
            maxSelect: 1,
            values: ["annual", "sick", "compassionate", "other"],
          },
          { name: "start_date", type: "date", required: true },
          { name: "end_date", type: "date", required: true },
          { name: "reason", type: "text", max: 1000 },
          {
            name: "status",
            type: "select",
            required: true,
            maxSelect: 1,
            values: ["pending", "approved", "rejected"],
          },
          { name: "approver", type: "relation", maxSelect: 1, collectionId: users.id },
          { name: "approver_comment", type: "text", max: 1000 },
          { name: "days", type: "number" },
          { name: "created_by", type: "relation", maxSelect: 1, collectionId: users.id },
          { name: "updated_by", type: "relation", maxSelect: 1, collectionId: users.id },
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
        indexes: [
          "CREATE INDEX idx_leave_staff ON leave_requests (staff)",
          "CREATE INDEX idx_leave_status ON leave_requests (status)",
          "CREATE INDEX idx_leave_dates ON leave_requests (start_date, end_date)",
        ],
      });
      app.save(leave);
    }

    // ---- attendance_settings: single config row (admin-managed) ----------
    let settings;
    try {
      settings = app.findCollectionByNameOrId("attendance_settings");
    } catch (_) {
      settings = new Collection({
        type: "base",
        name: "attendance_settings",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.role = 'admin'",
        updateRule: "@request.auth.role = 'admin'",
        deleteRule: "@request.auth.role = 'admin'",
        fields: [
          { name: "standard_start_time", type: "text", required: true, max: 5 },
          { name: "annual_leave_allocation", type: "number", required: true, min: 0 },
          { name: "updated_by", type: "relation", maxSelect: 1, collectionId: users.id },
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
      });
      app.save(settings);

      // Seed the single default config row.
      const row = new Record(settings);
      row.set("standard_start_time", "08:00");
      row.set("annual_leave_allocation", 21);
      app.save(row);
    }
  },
  (app) => {
    for (const name of ["attendance_clock", "leave_requests", "attendance_settings"]) {
      try {
        const col = app.findCollectionByNameOrId(name);
        app.delete(col);
      } catch (e) {
        if (!String(e).includes("no rows")) throw e;
      }
    }
  },
);
