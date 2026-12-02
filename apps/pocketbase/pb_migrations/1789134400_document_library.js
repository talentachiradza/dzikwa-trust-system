/// <reference path="../pb_data/types.d.ts" />

// Document Library — a shared file store where staff upload documents and tag
// them by Programme, Project and Document Type. Searchable by tag and upload
// date from the frontend. Read access is open to all signed-in staff; writes
// are restricted to non-board staff; deletes to oversight roles.
migrate(
  (app) => {
    let projects;
    try {
      projects = app.findCollectionByNameOrId("projects");
    } catch (_) {
      projects = null;
    }
    let users;
    try {
      users = app.findCollectionByNameOrId("users");
    } catch (_) {
      users = null;
    }

    let collection;
    try {
      collection = app.findCollectionByNameOrId("documents");
    } catch (_) {
      collection = new Collection({
        type: "base",
        name: "documents",
        // Shared library — every signed-in staff member can browse documents.
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        // Any non-board staff member may upload / update documents.
        createRule: "@request.auth.id != '' && @request.auth.role != 'board'",
        updateRule: "@request.auth.id != '' && @request.auth.role != 'board'",
        // Only oversight roles may remove documents from the library.
        deleteRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'executive' || @request.auth.role = 'programme_manager'",
        fields: [
          { name: "title", type: "text", required: true, max: 200 },
          {
            name: "file",
            type: "file",
            required: true,
            maxSelect: 1,
            maxSize: 10485760,
            mimeTypes: [
              "image/jpeg",
              "image/png",
              "image/webp",
              "image/gif",
              "application/pdf",
              "application/msword",
              "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
              "application/vnd.ms-excel",
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
              "application/vnd.openxmlformats-officedocument.presentationml.presentation",
              "text/plain",
            ],
          },
          {
            name: "programme",
            type: "select",
            maxSelect: 1,
            values: ["education", "wellbeing", "edu4talent", "refosec", "none"],
          },
          {
            name: "project",
            type: "relation",
            maxSelect: 1,
            collectionId: projects ? projects.id : "",
            cascadeDelete: false,
          },
          {
            name: "document_type",
            type: "select",
            required: true,
            maxSelect: 1,
            values: [
              "report",
              "receipt",
              "photo",
              "certificate",
              "agreement",
              "other",
            ],
          },
          { name: "notes", type: "text", max: 1000 },
          {
            name: "created_by",
            type: "relation",
            maxSelect: 1,
            collectionId: users ? users.id : "",
          },
          {
            name: "updated_by",
            type: "relation",
            maxSelect: 1,
            collectionId: users ? users.id : "",
          },
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
        indexes: [
          "CREATE INDEX idx_documents_programme ON documents (programme)",
          "CREATE INDEX idx_documents_type ON documents (document_type)",
          "CREATE INDEX idx_documents_project ON documents (project)",
        ],
      });
      app.save(collection);
    }
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId("documents");
      app.delete(collection);
    } catch (e) {
      if (e.message.includes("no rows in result set")) {
        console.log("documents collection not found, skipping revert");
        return;
      }
      throw e;
    }
  },
);
