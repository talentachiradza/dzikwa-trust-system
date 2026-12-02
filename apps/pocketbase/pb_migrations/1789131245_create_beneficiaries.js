/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    let collection;
    try {
      collection = app.findCollectionByNameOrId("beneficiaries");
    } catch (_) {
      collection = new Collection({
        type: "base",
        name: "beneficiaries",
        // Shared organisational registry: every signed-in staff member can
        // read it; Board/Trustee role is view-only; only Admin and Programme
        // Managers may delete records.
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != '' && @request.auth.role != 'board'",
        updateRule: "@request.auth.id != '' && @request.auth.role != 'board'",
        deleteRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'programme_manager'",
        fields: [
          { name: "beneficiary_id", type: "text", max: 20 },
          { name: "full_name", type: "text", required: true, max: 200 },
          { name: "date_of_birth", type: "date" },
          {
            name: "gender",
            type: "select",
            maxSelect: 1,
            values: ["female", "male", "other"],
          },
          { name: "guardian_name", type: "text", max: 200 },
          { name: "guardian_contact", type: "text", max: 100 },
          { name: "address", type: "text", max: 500 },
          { name: "school", type: "text", max: 200 },
          { name: "grade", type: "text", max: 50 },
          { name: "enrollment_date", type: "date" },
          {
            name: "status",
            type: "select",
            required: true,
            maxSelect: 1,
            values: ["active", "inactive", "graduated"],
          },
          {
            name: "programmes",
            type: "select",
            maxSelect: 4,
            values: ["education", "wellbeing", "edu4talent", "refosec"],
          },
          {
            name: "photo",
            type: "file",
            maxSelect: 1,
            maxSize: 5242880,
            mimeTypes: ["image/jpeg", "image/png", "image/webp"],
            thumbs: ["200x200"],
          },
          { name: "notes", type: "text" },
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
        indexes: [
          "CREATE UNIQUE INDEX idx_beneficiaries_bid ON beneficiaries (beneficiary_id)",
          "CREATE INDEX idx_beneficiaries_status ON beneficiaries (status)",
          "CREATE INDEX idx_beneficiaries_school ON beneficiaries (school)",
        ],
      });
      app.save(collection);
    }

    // Seed a representative starter registry so the dashboard and lists are
    // meaningful on first login. IDs are set explicitly; the runtime hook
    // only assigns an ID when one is missing.
    const seeds = [
      ["DT-000001", "Tadiwa Mukono", "2011-03-14", "male", "Rudo Mukono", "+263 77 210 4455", "Stand 412, Dzivarasekwa 2", "Dzivarasekwa 1 Primary School", "Grade 6", "2022-01-10", "active", ["education", "wellbeing"], "Excels in mathematics; receives learning support and termly wellness check-ins."],
      ["DT-000002", "Chipo Marowa", "2009-07-02", "female", "Tendai Marowa", "+263 71 882 3091", "House 88, Dzivarasekwa 4", "Dzivarasekwa High School", "Form 3", "2021-09-05", "active", ["education", "edu4talent"], "Part of the Edu4Talent drama programme; school fees covered for the current year."],
      ["DT-000003", "Rumbidzai Chikafu", "2013-11-25", "female", "Memory Chikafu", "+263 78 455 1277", "Stand 230, Dzivarasekwa 1", "Dzivarasekwa 1 Primary School", "Grade 4", "2023-02-01", "active", ["wellbeing"], "Enrolled after referral from community health worker; nutrition support ongoing."],
      ["DT-000004", "Tinashe Gumbo", "2007-05-18", "male", "Farai Gumbo", "+263 77 903 6642", "House 15, Dzivarasekwa 3", "Dzivarasekwa High School", "Form 4", "2020-01-15", "graduated", ["education", "refosec"], "Completed O-Levels in 2024; transitioned to the RefoSec alumni mentorship track."],
      ["DT-000005", "Nyasha Dube", "2012-09-08", "female", "Sibongile Dube", "+263 71 334 9082", "Stand 517, Dzivarasekwa 2", "Kuwadzana 2 Primary School", "Grade 5", "2022-08-20", "active", ["education"], "Walks 3km to school; received bicycle through the mobility support initiative."],
      ["DT-000006", "Kudakwashe Mapfumo", "2010-01-30", "male", "Chiedza Mapfumo", "+263 78 611 2450", "House 302, Dzivarasekwa 4", "Dzivarasekwa High School", "Form 2", "2023-01-09", "active", ["edu4talent", "wellbeing"], "Talented footballer; attends weekend coaching and counselling sessions."],
      ["DT-000007", "Rutendo Zvobgo", "2014-06-12", "female", "Paida Zvobgo", "+263 77 145 8830", "Stand 96, Dzivarasekwa 1", "Dzivarasekwa 1 Primary School", "Grade 3", "2024-01-08", "active", ["wellbeing", "refosec"], "Youngest of three siblings in the programme; family receives food parcel support."],
      ["DT-000008", "Munashe Chirwa", "2008-12-03", "male", "Loveness Chirwa", "+263 71 770 5519", "House 441, Dzivarasekwa 3", "Dzivarasekwa High School", "Form 4", "2021-01-11", "inactive", ["education"], "Temporarily relocated to rural Gutu; status under review by programme manager."],
    ];

    for (const s of seeds) {
      try {
        app.findFirstRecordByFilter("beneficiaries", "beneficiary_id = '" + s[0] + "'");
        continue;
      } catch (_) {}
      const rec = new Record(collection);
      rec.set("beneficiary_id", s[0]);
      rec.set("full_name", s[1]);
      rec.set("date_of_birth", s[2]);
      rec.set("gender", s[3]);
      rec.set("guardian_name", s[4]);
      rec.set("guardian_contact", s[5]);
      rec.set("address", s[6]);
      rec.set("school", s[7]);
      rec.set("grade", s[8]);
      rec.set("enrollment_date", s[9]);
      rec.set("status", s[10]);
      rec.set("programmes", s[11]);
      rec.set("notes", s[12]);
      app.save(rec);
    }
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId("beneficiaries");
      app.delete(collection);
    } catch (e) {
      if (e.message.includes("no rows in result set")) return;
      throw e;
    }
  },
);
