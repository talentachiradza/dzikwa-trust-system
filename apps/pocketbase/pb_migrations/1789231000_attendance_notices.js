/// <reference path="../pb_data/types.d.ts" />

// Proactive "Report Late / Absence" notices.
//
// A staff member can submit a notice BEFORE the fact saying they will be late
// or absent for a given day, with a required reason. The notice is linked to
// that staff member's attendance_clock record for that specific day by
// (staff, date) — so when Admin/Executive reviews the attendance log, the
// prior notice and its reason appear right alongside the Late/Absent entry.
//
// The notice does NOT change the actual Late/Absent status — the clock-in
// time (or lack of one) still determines that, exactly as already built.
// Admin may, after reviewing the reason, mark the notice "Excused", which is
// visually distinct in the attendance log and monthly summary.
//
// Staff can view their own notices and whether they were marked Excused, but
// cannot edit a notice after Admin has reviewed/responded to it.

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");

    // ---- attendance_notices collection ----
    let notices;
    try {
      notices = app.findCollectionByNameOrId("attendance_notices");
    } catch (_) {
      notices = new Collection({
        type: "base",
        name: "attendance_notices",
        // Owner (staff) can list/view their own notices; Admin and Executive
        // can list/view all (to review them alongside the attendance log).
        listRule:
          "@request.auth.id != '' && (@request.auth.id = staff || @request.auth.role = 'admin' || @request.auth.role = 'executive')",
        viewRule:
          "@request.auth.id != '' && (@request.auth.id = staff || @request.auth.role = 'admin' || @request.auth.role = 'executive')",
        // Only self can create a notice for themselves.
        createRule: "@request.auth.id != '' && @request.auth.id = @request.body.staff",
        // Owner may update ONLY while unreviewed, and may not change protected
        // fields (staff/date/status/review/excuse). Admin/Executive may update
        // to review/excuse. Once reviewed=true, the owner branch is blocked.
        updateRule:
          "@request.auth.id != '' && (" +
          "(@request.auth.id = staff && reviewed = false && " +
          "@request.body.staff:changed = false && @request.body.date:changed = false && " +
          "@request.body.expected_status:changed = false && @request.body.reviewed:changed = false && " +
          "@request.body.reviewed_by:changed = false && @request.body.reviewed_at:changed = false && " +
          "@request.body.excused:changed = false && @request.body.excused_by:changed = false && " +
          "@request.body.excused_at:changed = false && @request.body.excused_note:changed = false) || " +
          "@request.auth.role = 'admin' || @request.auth.role = 'executive'" +
          ")",
        // Owner may delete own unreviewed notice; admin/exec may delete any.
        deleteRule:
          "@request.auth.id != '' && ((@request.auth.id = staff && reviewed = false) || @request.auth.role = 'admin' || @request.auth.role = 'executive')",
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
          {
            name: "expected_status",
            type: "select",
            required: true,
            maxSelect: 1,
            values: ["running_late", "will_be_absent"],
          },
          // Expected arrival time as "HH:MM" (only meaningful when running late).
          { name: "expected_arrival", type: "text", max: 5 },
          { name: "reason", type: "text", required: true, max: 1000 },
          // Review / excuse state — set by Admin/Executive.
          { name: "reviewed", type: "bool" },
          {
            name: "reviewed_by",
            type: "relation",
            maxSelect: 1,
            collectionId: users.id,
            cascadeDelete: false,
          },
          { name: "reviewed_at", type: "date" },
          { name: "excused", type: "bool" },
          {
            name: "excused_by",
            type: "relation",
            maxSelect: 1,
            collectionId: users.id,
            cascadeDelete: false,
          },
          { name: "excused_at", type: "date" },
          { name: "excused_note", type: "text", max: 1000 },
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
          "CREATE UNIQUE INDEX idx_attnotices_staff_date ON attendance_notices (staff, date)",
        ],
      });
      app.save(notices);
    }

    // ---- add "attendance_notice" to the notifications type select ----
    try {
      const notifs = app.findCollectionByNameOrId("notifications");
      const typeField = notifs.fields.getByName("type");
      if (typeField) {
        const vals = typeField.values;
        const list = (vals && typeof vals.slice === "function") ? vals.slice() : (Array.isArray(vals) ? vals.slice() : []);
        if (list.indexOf("attendance_notice") === -1) {
          list.push("attendance_notice");
          typeField.values = list;
        }
      }
      app.save(notifs);
    } catch (err) {
      // notifications collection may not exist in a fresh env; non-fatal.
    }
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId("attendance_notices"));
    } catch (_) {}
    try {
      const notifs = app.findCollectionByNameOrId("notifications");
      const typeField = notifs.fields.getByName("type");
      if (typeField) {
        const vals = typeField.values;
        const list = (vals && typeof vals.slice === "function") ? vals.slice() : (Array.isArray(vals) ? vals.slice() : []);
        const filtered = list.filter((v) => v !== "attendance_notice");
        typeField.values = filtered;
      }
      app.save(notifs);
    } catch (_) {}
  },
);
