/// <reference path="../pb_data/types.d.ts" />

// Security audit — tighten API access rules so the server-side authorization
// matches the route guards already enforced in the UI.
//
// Before this migration, five collections exposed sensitive organisational
// data (sponsor contact details + monthly amounts, donor/donation amounts,
// asset serial numbers & locations) to ANY authenticated user via the REST
// API, even though their pages are route-guarded to oversight roles only.
// A non-oversight staff member (e.g. education_staff) could read donation
// amounts directly from /api/collections/donations/records.
//
// This migration aligns list/view rules with the page route guards, and
// tightens sponsors/sponsor_communications create/update to the same role
// set the UI already uses (canWriteSponsorship). Board/Trustee remains
// view-only everywhere (read allowed, write never). No UI, feature, or
// data shape is changed.
migrate(
  (app) => {
    // Oversight read sets (must mirror NAV_ITEMS roles in apps/web/src/lib/roles.js).
    const sponsorshipRead =
      "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager' || @request.auth.role = 'edu4talent_staff' || @request.auth.role = 'finance_staff' || @request.auth.role = 'me_staff' || @request.auth.role = 'board'";
    const sponsorshipWrite =
      "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager' || @request.auth.role = 'edu4talent_staff'";
    const donorRead =
      "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager' || @request.auth.role = 'finance_staff' || @request.auth.role = 'me_staff' || @request.auth.role = 'board'";
    const assetRead =
      "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager' || @request.auth.role = 'finance_staff' || @request.auth.role = 'me_staff' || @request.auth.role = 'board'";

    // --- sponsors: tighten read + write ---
    const sponsors = app.findCollectionByNameOrId("sponsors");
    sponsors.listRule = sponsorshipRead;
    sponsors.viewRule = sponsorshipRead;
    sponsors.createRule = sponsorshipWrite;
    sponsors.updateRule = sponsorshipWrite;
    // deleteRule already admin/programme_manager/executive — unchanged.
    app.save(sponsors);

    // --- sponsor_communications: tighten read + write ---
    const comms = app.findCollectionByNameOrId("sponsor_communications");
    comms.listRule = sponsorshipRead;
    comms.viewRule = sponsorshipRead;
    comms.createRule = sponsorshipWrite;
    comms.updateRule = sponsorshipWrite;
    // deleteRule already admin/programme_manager/executive — unchanged.
    app.save(comms);

    // --- donors: tighten read only (write already correct) ---
    const donors = app.findCollectionByNameOrId("donors");
    donors.listRule = donorRead;
    donors.viewRule = donorRead;
    app.save(donors);

    // --- donations: tighten read only (write already correct) ---
    const donations = app.findCollectionByNameOrId("donations");
    donations.listRule = donorRead;
    donations.viewRule = donorRead;
    app.save(donations);

    // --- assets: tighten read only (write already correct) ---
    const assets = app.findCollectionByNameOrId("assets");
    assets.listRule = assetRead;
    assets.viewRule = assetRead;
    app.save(assets);
  },
  (app) => {
    // Restore the previous (broader) rules exactly.
    const anyAuth = "@request.auth.id != ''";
    const anyNonBoard = "@request.auth.id != '' && @request.auth.role != 'board'";

    const sponsors = app.findCollectionByNameOrId("sponsors");
    sponsors.listRule = anyAuth;
    sponsors.viewRule = anyAuth;
    sponsors.createRule = anyNonBoard;
    sponsors.updateRule = anyNonBoard;
    app.save(sponsors);

    const comms = app.findCollectionByNameOrId("sponsor_communications");
    comms.listRule = anyAuth;
    comms.viewRule = anyAuth;
    comms.createRule = anyNonBoard;
    comms.updateRule = anyNonBoard;
    app.save(comms);

    const donors = app.findCollectionByNameOrId("donors");
    donors.listRule = anyAuth;
    donors.viewRule = anyAuth;
    app.save(donors);

    const donations = app.findCollectionByNameOrId("donations");
    donations.listRule = anyAuth;
    donations.viewRule = anyAuth;
    app.save(donations);

    const assets = app.findCollectionByNameOrId("assets");
    assets.listRule = anyAuth;
    assets.viewRule = anyAuth;
    app.save(assets);
  },
);
