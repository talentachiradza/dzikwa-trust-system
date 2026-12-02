/// <reference path="../pb_data/types.d.ts" />

// In-app notification engine.
//
// A single self-contained GET /api/notifications/evaluate route runs ALL
// six triggers. The frontend calls it on app load (see useNotifications),
// so time-based alerts (grant deadline passed, 90 days since last sponsor
// update, budget thresholds, repeated absences) and event-based alerts
// (new leave request awaiting approval, academic performance drop) all fire
// whenever any user opens the app. Realtime then pushes the new rows to
// every subscribed recipient's notification panel.
//
// Dedup: notify() skips creating a notification for a (trigger_key,
// recipient) pair when an existing one is still unread, OR the most recent
// one was created within the re-notify interval. This prevents re-spamming
// the same unresolved condition on every page load.
//
// Why one self-contained handler instead of per-collection event hooks:
// PocketBase runs each hook callback in an isolated JSVM scope that cannot
// reliably reach helpers declared in the file's outer scope. Inlining every
// helper inside the single route handler guarantees they are all in scope.

routerAdd("GET", "/api/notifications/evaluate", (e) => {
  const app = $app;

  // Require an authenticated user. On custom routes the auth record is
  // exposed directly as e.auth (requestInfo() is a method, not a field).
  if (!e.auth) {
    return e.json(401, { error: "Authentication required" });
  }

  // ---------- helpers ----------
  function num(record, key) {
    const v = record.get(key);
    if (v === null || v === undefined || v === "") return 0;
    return Number(v) || 0;
  }

  function getSettings() {
    try {
      const rows = app.findRecordsByFilter("notification_settings", "id != ''");
      if (rows && rows.length > 0) return rows[0];
    } catch (_) {}
    return {
      get: function (k) {
        const d = {
          grant_deadline_days: 14,
          absence_threshold: 3,
          absence_period_days: 30,
          sponsorship_update_days: 90,
          budget_nearing_pct: 80,
          budget_over_pct: 100,
          renotify_interval_hours: 24,
        };
        return d[k];
      },
    };
  }

  function usersByRoles(roles) {
    let all = [];
    try {
      all = app.findRecordsByFilter("users", "id != ''");
    } catch (_) {
      all = [];
    }
    const out = [];
    for (const u of all) {
      if (roles.indexOf(u.get("role")) !== -1) out.push(u);
    }
    return out;
  }

  function escapeFilter(s) {
    return String(s).replace(/'/g, "''");
  }

  function todayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  function dayPart(s) {
    // PocketBase returns date fields as full ISO datetimes
    // (e.g. "2026-09-10T00:00:00.000Z"); normalise to "YYYY-MM-DD".
    return String(s || "").slice(0, 10);
  }

  function daysBetween(aStr, bStr) {
    const a = new Date(dayPart(aStr) + "T00:00:00Z").getTime();
    const b = new Date(dayPart(bStr) + "T00:00:00Z").getTime();
    return Math.round((b - a) / (24 * 60 * 60 * 1000));
  }

  // Create one notification per recipient with dedup.
  function notify(settings, payload) {
    const intervalMs = (num(settings, "renotify_interval_hours") || 24) * 60 * 60 * 1000;
    const now = new Date();
    let col;
    try {
      col = app.findCollectionByNameOrId("notifications");
    } catch (err) {
      app.logger().error("notifications collection missing", "err", String(err));
      return;
    }

    for (const uid of payload.recipientIds) {
      let existing = [];
      try {
        existing = app.findRecordsByFilter(
          "notifications",
          "trigger_key = '" + escapeFilter(payload.trigger_key) + "' && recipient = '" + escapeFilter(uid) + "'",
        );
      } catch (_) {
        existing = [];
      }

      if (existing && existing.length > 0) {
        let latest = existing[0];
        for (const r of existing) {
          if (new Date(r.get("created")) > new Date(latest.get("created"))) latest = r;
        }
        const isUnread = latest.get("read") === false;
        const ageMs = now.getTime() - new Date(latest.get("created")).getTime();
        if (isUnread || ageMs < intervalMs) continue; // still unresolved / recently notified
      }

      try {
        const row = new Record(col);
        row.set("type", payload.type);
        row.set("title", payload.title);
        row.set("message", payload.message || "");
        row.set("link", payload.link || "");
        row.set("record_collection", payload.record_collection || "");
        row.set("record_id", payload.record_id || "");
        row.set("severity", payload.severity || "info");
        row.set("recipient", uid);
        row.set("read", false);
        row.set("trigger_key", payload.trigger_key);
        app.save(row);
      } catch (err) {
        app.logger().error("notify save failed", "key", payload.trigger_key, "err", String(err));
      }
    }
  }

  function safeList(collection, filter) {
    try {
      return app.findRecordsByFilter(collection, filter);
    } catch (_) {
      return [];
    }
  }

  const settings = getSettings();

  // ---------- 1. ACADEMIC PERFORMANCE DROP ----------
  // Mirrors the Education module's client-side decline detection: group a
  // beneficiary's results by term, average per term, order terms by created
  // date, flag when the latest term average is below the previous.
  (function evalAcademic() {
    const recipientIds = usersByRoles(["education_staff", "admin", "executive"]).map((u) => u.id);
    if (recipientIds.length === 0) return;
    const all = safeList("academic_results", "id != ''");
    const byBen = {};
    for (const r of all) {
      const bid = r.get("beneficiary");
      if (!bid) continue;
      if (!byBen[bid]) byBen[bid] = { terms: {} };
      const term = r.get("term");
      if (!term) continue;
      if (!byBen[bid].terms[term]) byBen[bid].terms[term] = { sum: 0, count: 0, created: "" };
      const score = num(r, "score");
      if (!Number.isNaN(score)) byBen[bid].terms[term].sum += score;
      byBen[bid].terms[term].count += 1;
      const c = String(r.get("created") || "");
      if (c > byBen[bid].terms[term].created) byBen[bid].terms[term].created = c;
    }
    for (const bid in byBen) {
      const ordered = Object.keys(byBen[bid].terms)
        .map((name) => ({
          name: name,
          avg: byBen[bid].terms[name].count ? byBen[bid].terms[name].sum / byBen[bid].terms[name].count : 0,
          created: byBen[bid].terms[name].created,
        }))
        .sort((a, b) => (a.created < b.created ? 1 : -1));
      if (ordered.length < 2) continue;
      const latest = ordered[0];
      const prev = ordered[1];
      if (latest.avg < prev.avg) {
        let bname = "Beneficiary";
        try {
          const b = app.findRecordById("beneficiaries", bid);
          bname = b.get("full_name") || bname;
        } catch (_) {}
        notify(settings, {
          type: "academic_drop",
          title: "Performance drop: " + bname,
          message:
            bname + "'s average score dropped from " + Math.round(prev.avg) +
            " (" + prev.name + ") to " + Math.round(latest.avg) + " (" + latest.name + ").",
          link: "/beneficiaries/" + bid,
          record_collection: "beneficiaries",
          record_id: bid,
          severity: "warning",
          trigger_key: "academic_drop:" + bid,
          recipientIds: recipientIds,
        });
      }
    }
  })();

  // ---------- 2. GRANT REPORTING DEADLINE / OVERDUE ----------
  (function evalGrants() {
    const days = num(settings, "grant_deadline_days") || 14;
    const today = todayStr();
    const recipientIds = usersByRoles(["admin", "executive", "me_staff", "finance_staff"]).map((u) => u.id);
    if (recipientIds.length === 0) return;
    const grants = safeList("special_grants", "id != ''");
    for (const g of grants) {
      if (g.get("status") === "completed") continue;
      const deadline = dayPart(g.get("next_reporting_deadline"));
      if (!deadline) continue;
      const diff = daysBetween(today, deadline);
      const gname = g.get("grant_name") || "this grant";
      const funder = g.get("funder_name") || "—";
      if (diff < 0) {
        notify(settings, {
          type: "grant_overdue",
          title: "Grant report overdue: " + (g.get("grant_name") || g.get("funder_name") || "Grant"),
          message: "The reporting deadline for " + gname + " (" + funder + ") passed on " + deadline + ".",
          link: "/special-grants",
          record_collection: "special_grants",
          record_id: g.id,
          severity: "urgent",
          trigger_key: "grant_overdue:" + g.id,
          recipientIds: recipientIds,
        });
      } else if (diff <= days) {
        notify(settings, {
          type: "grant_deadline",
          title: "Grant report due soon: " + (g.get("grant_name") || g.get("funder_name") || "Grant"),
          message: "The next reporting deadline for " + gname + " (" + funder + ") is on " + deadline + " (in " + diff + " day" + (diff === 1 ? "" : "s") + ").",
          link: "/special-grants",
          record_collection: "special_grants",
          record_id: g.id,
          severity: "warning",
          trigger_key: "grant_deadline:" + g.id,
          recipientIds: recipientIds,
        });
      }
    }
  })();

  // ---------- 3. LEAVE REQUEST AWAITING APPROVAL ----------
  (function evalLeave() {
    const recipientIds = usersByRoles(["admin", "executive"]).map((u) => u.id);
    if (recipientIds.length === 0) return;
    const pending = safeList("leave_requests", "status = 'pending'");
    for (const r of pending) {
      const staffId = r.get("staff");
      let staffName = "A staff member";
      try {
        const u = app.findRecordById("users", staffId);
        staffName = u.get("name") || u.get("email") || staffName;
      } catch (_) {}
      notify(settings, {
        type: "leave_request",
        title: "Leave request awaiting approval: " + staffName,
        message:
          staffName + " submitted a " + (r.get("leave_type") || "leave") +
          " request from " + (r.get("start_date") || "—") + " to " + (r.get("end_date") || "—") + ".",
        link: "/leave",
        record_collection: "leave_requests",
        record_id: r.id,
        severity: "info",
        trigger_key: "leave_request:" + r.id,
        recipientIds: recipientIds,
      });
    }
  })();

  // ---------- 4. LOW ATTENDANCE / REPEATED ABSENCES ----------
  // Counts auto-generated "Absent — no clock-in" rows on attendance_clock
  // (status = 'absent') in the rolling window, so the threshold reflects
  // true attendance including no-shows — not just manually-logged absences.
  (function evalLowAttendance() {
    const threshold = num(settings, "absence_threshold") || 3;
    const periodDays = num(settings, "absence_period_days") || 30;
    const since = new Date(Date.now() - periodDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const recipientIds = usersByRoles(["admin", "executive"]).map((u) => u.id);
    if (recipientIds.length === 0) return;
    const records = safeList("attendance_clock", "status = 'absent' && date >= '" + since + " 00:00:00'");
    const counts = {};
    const names = {};
    for (const r of records) {
      const sid = r.get("staff");
      if (!sid) continue;
      counts[sid] = (counts[sid] || 0) + 1;
      if (!names[sid]) {
        try {
          const u = app.findRecordById("users", sid);
          names[sid] = u.get("name") || u.get("email") || "Staff";
        } catch (_) {
          names[sid] = "Staff";
        }
      }
    }
    for (const sid in counts) {
      if (counts[sid] >= threshold) {
        notify(settings, {
          type: "low_attendance",
          title: "Repeated absences: " + names[sid],
          message:
            names[sid] + " has been marked absent " + counts[sid] + " time" + (counts[sid] === 1 ? "" : "s") +
            " in the last " + periodDays + " days (threshold: " + threshold + ").",
          link: "/attendance",
          record_collection: "attendance_clock",
          record_id: sid,
          severity: "warning",
          trigger_key: "low_attendance:" + sid,
          recipientIds: recipientIds,
        });
      }
    }
  })();

  // ---------- 5. SPONSORSHIP UPDATE OVERDUE ----------
  (function evalSponsorship() {
    const days = num(settings, "sponsorship_update_days") || 90;
    const today = todayStr();
    const recipientIds = usersByRoles(["admin", "executive", "programme_manager", "edu4talent_staff"]).map((u) => u.id);
    if (recipientIds.length === 0) return;
    const sponsors = safeList("sponsors", "id != ''");
    for (const s of sponsors) {
      if (s.get("status") !== "active") continue;
      const comms = safeList("sponsor_communications", "sponsor = '" + escapeFilter(s.id) + "'");
      let lastDate = "";
      for (const c of comms) {
        const d = dayPart(c.get("date"));
        if (d && (!lastDate || d > lastDate)) lastDate = d;
      }
      if (!lastDate) {
        lastDate = dayPart(s.get("start_date")) || dayPart(s.get("created"));
      }
      if (!lastDate) continue;
      const diff = daysBetween(lastDate, today);
      if (diff >= days) {
        notify(settings, {
          type: "sponsorship_overdue",
          title: "Sponsorship update overdue: " + (s.get("sponsor_name") || "Sponsor"),
          message:
            "No update has been logged for " + (s.get("sponsor_name") || "this sponsor") +
            " in " + diff + " day" + (diff === 1 ? "" : "s") +
            " (last update: " + lastDate + "; threshold: " + days + " days).",
          link: "/sponsorship",
          record_collection: "sponsors",
          record_id: s.id,
          severity: "warning",
          trigger_key: "sponsorship_overdue:" + s.id,
          recipientIds: recipientIds,
        });
      }
    }
  })();

  // ---------- 6. BUDGET NEARING / OVER LIMIT ----------
  (function evalBudgets() {
    const nearPct = num(settings, "budget_nearing_pct") || 80;
    const overPct = num(settings, "budget_over_pct") || 100;
    const recipientIds = usersByRoles(["finance_staff", "admin", "executive"]).map((u) => u.id);
    if (recipientIds.length === 0) return;
    const budgets = safeList("budgets", "id != ''");
    const expenditures = safeList("expenditures", "id != ''");
    const spendByProject = {};
    for (const ex of expenditures) {
      const pid = ex.get("project");
      if (!pid) continue;
      spendByProject[pid] = (spendByProject[pid] || 0) + num(ex, "amount");
    }
    const projectName = function (pid) {
      try {
        const p = app.findRecordById("projects", pid);
        return p.get("project_name") || "Project";
      } catch (_) {
        return "Project";
      }
    };
    for (const b of budgets) {
      const pid = b.get("project");
      if (!pid) continue;
      const total = num(b, "total_amount");
      if (total <= 0) continue;
      const spent = spendByProject[pid] || 0;
      const pct = Math.round((spent / total) * 100);
      const name = projectName(pid);
      if (pct >= overPct) {
        notify(settings, {
          type: "budget_over",
          title: "Budget exceeded: " + name,
          message: name + " has spent " + pct + "% of its budget (" + spent + " of " + total + ").",
          link: "/finance",
          record_collection: "budgets",
          record_id: b.id,
          severity: "urgent",
          trigger_key: "budget_over:" + b.id,
          recipientIds: recipientIds,
        });
      } else if (pct >= nearPct) {
        notify(settings, {
          type: "budget_nearing",
          title: "Budget nearing limit: " + name,
          message: name + " has spent " + pct + "% of its budget (" + spent + " of " + total + ").",
          link: "/finance",
          record_collection: "budgets",
          record_id: b.id,
          severity: "warning",
          trigger_key: "budget_nearing:" + b.id,
          recipientIds: recipientIds,
        });
      }
    }
  })();

  return e.json(200, { ok: true });
});
