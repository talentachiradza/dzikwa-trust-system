/// <reference path="../pb_data/types.d.ts" />

// Proactive late/absence notice → immediate notification to Admin & Executive.
//
// Fires the moment a staff member submits an attendance_notices record. It
// creates one notification row per Admin/Executive user (using the existing
// notifications collection + realtime panel), so management sees the notice
// in real time rather than only when reviewing the attendance log later.
//
// Self-contained: PocketBase runs each hook callback in an isolated JSVM
// scope that cannot reach helpers declared at the file's outer scope, so
// every helper is inlined inside the callback.

onRecordAfterCreateSuccess((e) => {
  const app = $app;

  function dayPart(s) {
    return String(s || "").slice( 0, 10);
  }
  function escapeFilter(s) {
    return String(s).replace(/'/g, "''");
  }
  function safeList(collection, filter) {
    try {
      return app.findRecordsByFilter(collection, filter);
    } catch (_) {
      return [];
    }
  }

  const record = e.record;
  const staffId = record.get("staff");
  const date = dayPart(record.get("date"));
  const expectedStatus = record.get("expected_status"); // running_late | will_be_absent
  const expectedArrival = record.get("expected_arrival") || "";
  const reason = record.get("reason") || "";

  // Resolve the staff member's display name.
  let staffName = "A staff member";
  try {
    const u = app.findRecordById("users", staffId);
    staffName = u.get("name") || u.get("email") || staffName;
  } catch (_) {}

  const isAbsent = expectedStatus === "will_be_absent";
  const statusLabel = isAbsent ? "Will be absent" : "Running late";
  const severity = isAbsent ? "warning" : "info";

  let title = statusLabel + " notice: " + staffName;
  let message =
    staffName + " reported " + (isAbsent ? "they will be ABSENT" : "they are running LATE") +
    " on " + date + ".";
  if (!isAbsent && expectedArrival) message += " Expected arrival: " + expectedArrival + ".";
  if (reason) message += " Reason: " + reason;

  // Recipients: all Admin and Executive Management users.
  const recipients = safeList("users", "id != ''");
  const recipientIds = [];
  for (let i = 0; i < recipients.length; i++) {
    const r = recipients[i];
    const role = r.get("role");
    if (role === "admin" || role === "executive") recipientIds.push(r.id);
  }
  if (recipientIds.length === 0) return;

  let notifsCol;
  try {
    notifsCol = app.findCollectionByNameOrId("notifications");
  } catch (err) {
    app.logger().error("notifications collection missing", "err", String(err));
    return;
  }

  const triggerKey = "attendance_notice:" + record.id;
  const link = "/attendance";

  for (let i = 0; i < recipientIds.length; i++) {
    try {
      const row = new Record(notifsCol);
      row.set("type", "attendance_notice");
      row.set("title", title);
      row.set("message", message);
      row.set("link", link);
      row.set("record_collection", "attendance_notices");
      row.set("record_id", record.id);
      row.set("severity", severity);
      row.set("recipient", recipientIds[i]);
      row.set("read", false);
      row.set("trigger_key", triggerKey);
      app.save(row);
    } catch (err) {
      app.logger().error("attendance notice notify failed", "recipient", recipientIds[i], "err", String(err));
    }
  }
}, "attendance_notices");
