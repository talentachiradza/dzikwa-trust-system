/// <reference path="../pb_data/types.d.ts" />

// Staff Management module — extends the users auth collection with department
// and phone fields for staff profiles, opens the staff directory to all
// signed-in staff (so the directory and project responsible-staff dropdown
// work for non-admins too), and adds a staff_attendance collection for a
// simple leave / attendance log.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");

    // --- Extend users with department + phone (non-privileged) ---
    if (!users.fields.getByName("department")) {
      users.fields.add(new TextField({ name: "department", max: 120 }));
    }
    if (!users.fields.getByName("phone")) {
      users.fields.add(new TextField({ name: "phone", max: 50 }));
    }

    // Open the staff directory to every signed-in staff member (internal
    // directory). create/delete stay admin-only; self-update still cannot
    // change role (privileged-field lock preserved).
    users.listRule = "@request.auth.id != ''";
    users.viewRule = "@request.auth.id != ''";
    // createRule / updateRule / deleteRule already set correctly by the
    // earlier users_roles migration (admin create, self+role-lock update,
    // admin delete). Keep them as-is.

    app.save(users);

    // --- staff_attendance collection ---
    let attendance;
    try {
      attendance = app.findCollectionByNameOrId("staff_attendance");
    } catch (_) {
      attendance = new Collection({
        type: "base",
        name: "staff_attendance",
        // Internal staff log — every signed-in staff member can read;
        // oversight roles record entries; admin/executive delete.
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'",
        updateRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'",
        deleteRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive'",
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
            name: "status",
            type: "select",
            required: true,
            maxSelect: 1,
            values: ["present", "absent", "leave", "remote", "sick"],
          },
          { name: "notes", type: "text", max: 500 },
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
          "CREATE INDEX idx_staff_att_staff ON staff_attendance (staff)",
          "CREATE INDEX idx_staff_att_date ON staff_attendance (date)",
        ],
      });
      app.save(attendance);
    }

    // --- Seed a few staff accounts so the directory & leave log are
    //     meaningful. Strong unique passwords; revealed to the admin only. ---
    const seedStaff = [
      ["Tariro Ncube", "tariro@dzikwatrust.org", "Edu4Talent#Staff2026", "education_staff", "Education", "+263 77 200 1190"],
      ["Blessing Moyo", "blessing@dzikwatrust.org", "Wellbeing#Staff2026q", "wellbeing_staff", "Wellbeing", "+263 71 552 0042"],
      ["Farai Dube", "farai@dzikwatrust.org", "Finance#Staff2026xz", "finance_staff", "Finance", "+263 78 901 2275"],
    ];

    const createdStaff = [];
    for (const s of seedStaff) {
      const [name, email, password, role, department, phone] = s;
      try {
        app.findAuthRecordByEmail("users", email);
        continue;
      } catch (_) {}
      const rec = new Record(users);
      rec.setEmail(email);
      rec.setPassword(password);
      rec.set("name", name);
      rec.set("role", role);
      rec.set("department", department);
      rec.set("phone", phone);
      rec.set("emailVisibility", true);
      rec.set("verified", true);
      app.save(rec);
      createdStaff.push(rec);
    }

    // Include the admin in the directory for leave-log seeding.
    let admin = null;
    try {
      admin = app.findAuthRecordByEmail("users", "admin@dzikwatrust.org");
    } catch (_) {}
    if (admin) createdStaff.push(admin);

    // --- Seed sample leave / attendance entries ---
    const today = new Date();
    const iso = (d) => d.toISOString().slice(0, 10);
    const dayOffset = (n) => {
      const d = new Date(today);
      d.setDate(d.getDate() - n);
      return iso(d);
    };

    const logSeeds = [
      // admin
      [admin && admin.id, dayOffset(1), "present", ""],
      [admin && admin.id, dayOffset(2), "present", ""],
      [admin && admin.id, dayOffset(3), "remote", "Working from field office"],
    ].filter((r) => r[0]);

    // one or two entries per seeded staff member
    const staffById = {};
    for (const u of createdStaff) staffById[u.id] = u;
    const staffList = createdStaff.filter((u) => u.get("email") !== "admin@dzikwatrust.org");
    if (staffList[0]) {
      logSeeds.push([staffList[0].id, dayOffset(1), "present", ""]);
      logSeeds.push([staffList[0].id, dayOffset(4), "leave", "Approved annual leave"]);
    }
    if (staffList[1]) {
      logSeeds.push([staffList[1].id, dayOffset(1), "sick", "Medical appointment"]);
      logSeeds.push([staffList[1].id, dayOffset(2), "present", ""]);
    }
    if (staffList[2]) {
      logSeeds.push([staffList[2].id, dayOffset(1), "present", ""]);
      logSeeds.push([staffList[2].id, dayOffset(5), "absent", "Unreported absence — follow up"]);
    }

    for (const s of logSeeds) {
      try {
        app.findFirstRecordByFilter(
          "staff_attendance",
          "staff = '" + s[0] + "' && date = '" + s[1] + "'",
        );
        continue;
      } catch (_) {}
      const rec = new Record(attendance);
      rec.set("staff", s[0]);
      rec.set("date", s[1]);
      rec.set("status", s[2]);
      rec.set("notes", s[3]);
      if (admin) rec.set("created_by", admin.id);
      app.save(rec);
    }
  },
  (app) => {
    // Remove added user fields
    try {
      const u = app.findCollectionByNameOrId("users");
      u.fields.removeByName("department");
      u.fields.removeByName("phone");
      u.listRule = "id = @request.auth.id || @request.auth.role = 'admin'";
      u.viewRule = "id = @request.auth.id || @request.auth.role = 'admin'";
      app.save(u);
    } catch (e) {
      if (!e.message.includes("no rows in result set")) throw e;
    }
    // Drop staff_attendance
    try {
      app.delete(app.findCollectionByNameOrId("staff_attendance"));
    } catch (e) {
      if (!e.message.includes("no rows in result set")) throw e;
    }
    // Remove seeded staff accounts
    for (const email of [
      "tariro@dzikwatrust.org",
      "blessing@dzikwatrust.org",
      "farai@dzikwatrust.org",
    ]) {
      try {
        const r = app.findAuthRecordByEmail("users", email);
        app.delete(r);
      } catch (e) {
        if (!e.message.includes("no rows in result set")) throw e;
      }
    }
  },
);
