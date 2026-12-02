/// <reference path="../pb_data/types.d.ts" />

// Security audit delta — tighten API access rules on the collections added
// in the last build phase. UI/features unchanged; permissions only.
//
// Special Grants:
//   - list/view restricted to admin / executive / me_staff / finance_staff
//     (was also open to programme_manager and board — too broad).
//   - create/update restricted to admin / executive only (was also open to
//     finance_staff and programme_manager). delete was already admin/exec.
//   - Linked expenditure amounts remain protected by the expenditures
//     collection's own read rules (finance_staff/admin/executive only), so
//     general programme staff cannot expand/read them via the API.
//
// Staff Attendance (attendance_clock):
//   - list/view/create unchanged (owner self-only; admin/exec all).
//   - update: owner may still clock out (set clock_out/hours_worked) but can
//     no longer alter clock_in, date, or is_late after the fact. Only
//     admin/executive can edit those fields. Prevents quiet editing of past
//     clock-in times.
//
// Leave Requests:
//   - list/view/create unchanged (owner self-only; admin/exec all).
//   - update: restricted to admin/executive AND the approver must not be the
//     request's own staff (no self-approval). Owner can no longer edit a
//     submitted request (withdrawal is via delete on pending).
//   - delete: owner may withdraw their OWN pending request; admin/executive
//     may delete any. (Previously owner delete was blocked entirely, which
//     broke the UI's "withdraw" action.)
//
// Visitors & Volunteers: already correct (auth-required reads, non-board
// create/update, oversight delete) — intentionally untouched.

migrate(
  (app) => {
    // --- Special Grants ---
    const grants = app.findCollectionByNameOrId("special_grants");
    grants.listRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'me_staff' || @request.auth.role = 'finance_staff'";
    grants.viewRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'me_staff' || @request.auth.role = 'finance_staff'";
    grants.createRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'executive'";
    grants.updateRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'executive'";
    // deleteRule already admin/exec — left as-is.
    app.save(grants);

    // --- Staff Attendance (attendance_clock) ---
    const clock = app.findCollectionByNameOrId("attendance_clock");
    clock.updateRule =
      "@request.auth.id != '' && ((@request.auth.id = staff && @request.body.clock_in:changed = false && @request.body.date:changed = false && @request.body.is_late:changed = false) || @request.auth.role = 'admin' || @request.auth.role = 'executive')";
    app.save(clock);

    // --- Leave Requests ---
    const leave = app.findCollectionByNameOrId("leave_requests");
    leave.updateRule =
      "@request.auth.id != '' && (@request.auth.role = 'admin' || @request.auth.role = 'executive') && @request.auth.id != staff";
    leave.deleteRule =
      "@request.auth.id != '' && ((@request.auth.id = staff && status = 'pending') || @request.auth.role = 'admin' || @request.auth.role = 'executive')";
    app.save(leave);
  },
  (app) => {
    // Restore the exact prior rules.
    try {
      const grants = app.findCollectionByNameOrId("special_grants");
      grants.listRule =
        "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager' || @request.auth.role = 'finance_staff' || @request.auth.role = 'me_staff' || @request.auth.role = 'board'";
      grants.viewRule =
        "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager' || @request.auth.role = 'finance_staff' || @request.auth.role = 'me_staff' || @request.auth.role = 'board'";
      grants.createRule =
        "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'finance_staff' || @request.auth.role = 'programme_manager'";
      grants.updateRule =
        "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'finance_staff' || @request.auth.role = 'programme_manager'";
      app.save(grants);
    } catch (e) {
      if (!e.message.includes("no rows in result set")) throw e;
    }

    try {
      const clock = app.findCollectionByNameOrId("attendance_clock");
      clock.updateRule =
        "@request.auth.id != '' && (@request.auth.id = staff || @request.auth.role = 'admin' || @request.auth.role = 'executive')";
      app.save(clock);
    } catch (e) {
      if (!e.message.includes("no rows in result set")) throw e;
    }

    try {
      const leave = app.findCollectionByNameOrId("leave_requests");
      leave.updateRule =
        "@request.auth.id != '' && (@request.auth.id = staff || @request.auth.role = 'admin' || @request.auth.role = 'executive')";
      leave.deleteRule =
        "@request.auth.role = 'admin' || @request.auth.role = 'executive'";
      app.save(leave);
    } catch (e) {
      if (!e.message.includes("no rows in result set")) throw e;
    }
  },
);
