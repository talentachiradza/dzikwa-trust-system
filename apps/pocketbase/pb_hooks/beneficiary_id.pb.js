/// <reference path="../pb_data/types.d.ts" />

// Auto-assigns the next sequential Beneficiary ID (DT-000001, DT-000002, ...)
// when a record is created without one. The Beneficiary ID is the single
// source of truth that every future module links back to.
onRecordCreateRequest((e) => {
  if (!e.record.getString("beneficiary_id")) {
    let next = 1;
    try {
      const last = $app.findFirstRecordByFilter(
        "beneficiaries",
        "beneficiary_id != ''",
        "-beneficiary_id",
      );
      const n = parseInt(last.getString("beneficiary_id").replace("DT-", ""), 10);
      if (!isNaN(n)) next = n + 1;
    } catch (_) {}
    e.record.set("beneficiary_id", "DT-" + String(next).padStart(6, "0"));
  }
  e.next();
}, "beneficiaries");
