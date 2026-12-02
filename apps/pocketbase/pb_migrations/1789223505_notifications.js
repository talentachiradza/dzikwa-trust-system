/// <reference path="../pb_data/types.d.ts" />

// In-app notification system — notifications collection (one row per
// recipient, so read/unread is per-user) + admin-configurable thresholds.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");

    // ---- notifications collection ----
    let notifs;
    try {
      notifs = app.findCollectionByNameOrId("notifications");
    } catch (_) {
      notifs = new Collection({
        type: "base",
        name: "notifications",
        // Owner (recipient) can list/view their own notifications and mark
        // them read. Creates are server-side only (hooks/superuser), so
        // createRule is null. Admins can delete to clean up.
        listRule: "@request.auth.id != '' && @request.auth.id = recipient",
        viewRule: "@request.auth.id != '' && @request.auth.id = recipient",
        createRule: null,
        updateRule:
          "@request.auth.id != '' && @request.auth.id = recipient && " +
          "@request.body.type:changed = false && " +
          "@request.body.trigger_key:changed = false && " +
          "@request.body.recipient:changed = false && " +
          "@request.body.link:changed = false && " +
          "@request.body.record_id:changed = false && " +
          "@request.body.severity:changed = false",
        deleteRule: "@request.auth.role = 'admin'",
        fields: [
          {
            name: "type",
            type: "select",
            required: true,
            maxSelect: 1,
            values: [
              "academic_drop",
              "grant_deadline",
              "grant_overdue",
              "leave_request",
              "low_attendance",
              "sponsorship_overdue",
              "budget_nearing",
              "budget_over",
            ],
          },
          { name: "title", type: "text", required: true, max: 200 },
          { name: "message", type: "text", max: 1000 },
          { name: "link", type: "text", max: 300 },
          { name: "record_collection", type: "text", max: 60 },
          { name: "record_id", type: "text", max: 60 },
          {
            name: "severity",
            type: "select",
            maxSelect: 1,
            values: ["info", "warning", "urgent"],
          },
          {
            name: "recipient",
            type: "relation",
            required: true,
            maxSelect: 1,
            collectionId: users.id,
            cascadeDelete: true,
          },
          { name: "read", type: "bool" },
          { name: "read_at", type: "date" },
          { name: "trigger_key", type: "text", required: true, max: 200 },
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
        indexes: [
          "CREATE INDEX idx_notifs_recipient_read ON notifications (recipient, read)",
          "CREATE INDEX idx_notifs_trigger_recipient ON notifications (trigger_key, recipient)",
        ],
      });
      app.save(notifs);
    }

    // ---- notification_settings collection ----
    let settings;
    try {
      settings = app.findCollectionByNameOrId("notification_settings");
    } catch (_) {
      settings = new Collection({
        type: "base",
        name: "notification_settings",
        // Any signed-in staff can read the thresholds (the notification
        // evaluator uses them server-side); only Admin may change them.
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.role = 'admin'",
        updateRule: "@request.auth.role = 'admin'",
        deleteRule: "@request.auth.role = 'admin'",
        fields: [
          { name: "grant_deadline_days", type: "number", required: true, min: 1 },
          { name: "absence_threshold", type: "number", required: true, min: 1 },
          { name: "absence_period_days", type: "number", required: true, min: 1 },
          { name: "sponsorship_update_days", type: "number", required: true, min: 1 },
          { name: "budget_nearing_pct", type: "number", required: true, min: 1, max: 100 },
          { name: "budget_over_pct", type: "number", required: true, min: 1, max: 200 },
          { name: "renotify_interval_hours", type: "number", required: true, min: 1 },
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
      });
      app.save(settings);
    }

    // Seed a single default settings row if none exists.
    let existing = [];
    try {
      existing = app.findRecordsByFilter("notification_settings", "id != ''");
    } catch (_) {
      existing = [];
    }
    if (!existing || existing.length === 0) {
      const row = new Record(settings);
      row.set("grant_deadline_days", 14);
      row.set("absence_threshold", 3);
      row.set("absence_period_days", 30);
      row.set("sponsorship_update_days", 90);
      row.set("budget_nearing_pct", 80);
      row.set("budget_over_pct", 100);
      row.set("renotify_interval_hours", 24);
      app.save(row);
    }
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId("notifications"));
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId("notification_settings"));
    } catch (_) {}
  },
);
