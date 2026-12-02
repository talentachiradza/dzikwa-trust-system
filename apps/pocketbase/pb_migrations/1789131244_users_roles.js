/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");

    if (!users.fields.getByName("role")) {
      users.fields.add(
        new SelectField({
          name: "role",
          required: true,
          maxSelect: 1,
          values: [
            "admin",
            "executive",
            "programme_manager",
            "education_staff",
            "wellbeing_staff",
            "edu4talent_staff",
            "refosec_staff",
            "finance_staff",
            "me_staff",
            "board",
          ],
        }),
      );
    }

    // Admins manage all users; everyone else can only see/update themselves
    // and can never change their own role (privileged field lock).
    users.listRule = "id = @request.auth.id || @request.auth.role = 'admin'";
    users.viewRule = "id = @request.auth.id || @request.auth.role = 'admin'";
    users.createRule = "@request.auth.role = 'admin'";
    users.updateRule =
      "(id = @request.auth.id && @request.body.role:changed = false) || @request.auth.role = 'admin'";
    users.deleteRule = "@request.auth.role = 'admin'";

    const pw = users.fields.getByName("password");
    pw.min = Math.max(pw.min || 0, 10);

    app.save(users);

    // Seed the first administrator account (explicitly required so the admin
    // can sign in and create the rest of the team).
    try {
      app.findAuthRecordByEmail("users", "admin@dzikwatrust.org");
    } catch (_) {
      const admin = new Record(users);
      admin.setEmail("admin@dzikwatrust.org");
      admin.setPassword("Dz1kwa#Trust2026xK");
      admin.set("name", "System Administrator");
      admin.set("role", "admin");
      admin.set("verified", true);
      app.save(admin);
    }
  },
  (app) => {
    try {
      const admin = app.findAuthRecordByEmail("users", "admin@dzikwatrust.org");
      app.delete(admin);
    } catch (e) {
      if (!e.message.includes("no rows in result set")) throw e;
    }

    const users = app.findCollectionByNameOrId("users");
    users.fields.removeByName("role");
    users.listRule = "id = @request.auth.id";
    users.viewRule = "id = @request.auth.id";
    users.createRule = "";
    users.updateRule = "id = @request.auth.id";
    users.deleteRule = "id = @request.auth.id";
    app.save(users);
  },
);
