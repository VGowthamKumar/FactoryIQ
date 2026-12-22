# Nexgile — FactoryIQ Manufacturing Excellence Portal

FactoryIQ is a full-stack MERN manufacturing management **prototype / MVP**, built from the two-page functional overview. The React application is a responsive workspace for program/project visibility, production, quality, supply chain, after-sales and collaboration. The Express API uses real MongoDB collections through Mongoose.

## Requirements to run locally

- Node.js **20.19+** or **22.12+** (LTS is recommended) and npm
- MongoDB Community Server (running locally) **or** a MongoDB Atlas database
- Internet connection for the first dependency installation
- VS Code is optional

### Quick start (Windows CMD / PowerShell, macOS or Linux)

1. Extract the ZIP, open its **FactoryIQ** folder in VS Code, and open a terminal in that folder.
2. Start MongoDB. If you installed MongoDB as a Windows service, verify the MongoDB Server service is running (Windows Services). Compass is a database browser, **not** the database server. Alternatively, with Docker installed, run `docker compose up -d` to start the included local MongoDB container.

3. Run these commands from the FactoryIQ folder:

```bash
npm ci
node setup.mjs
npm run seed
npm run dev
```

`node setup.mjs` creates `backend/.env` with a random JWT secret and the default local database URL. It does not overwrite an existing file. If you use MongoDB Atlas, change `MONGO_URI` in that file **before seeding**, following your Atlas connection instructions. Do not commit the file.

4. Open **http://localhost:5173**. The API runs at **http://localhost:5000/api**. Its health check is `GET /api/health`.
5. Sign in using a demo account. The login page has shortcuts to fill these credentials.

| Role | Email | Password |
|---|---|---|
| Admin | admin@factoryiq.demo | FactoryIQ@123 |
| Internal employee | employee@factoryiq.demo | FactoryIQ@123 |
| Apex Electronics customer | customer@factoryiq.demo | FactoryIQ@123 |
| Vertex Mobility customer | vertex@factoryiq.demo | FactoryIQ@123 |

Seeded companies, people, projects and numbers are illustrative test data, not live factory data. The seed is idempotent: existing data and account passwords are retained. It is disabled if NODE_ENV=production. These public demo credentials must not be used in a real deployment.

**Windows convenience:** after installing and starting MongoDB, you can double-click `start-dev.bat` from the extracted project. If using Atlas, configure the generated .env first before running the seed manually.

### Production build / single server

```bash
npm ci
node setup.mjs
npm run build
npm start
```

Open **http://localhost:5000**. The Express application serves the compiled React frontend and the API together. You need a configured database and accounts. This is a prototype production build, not a production-hardened hosting recipe. Before real deployment, use private credentials, provision accounts through a secure bootstrap process, require HTTPS, apply storage/backup policies and remove the demo shortcuts.

## Implemented functionality

- JWT login with hashed bcrypt passwords, session verification, employee/admin/customer roles, customer-account isolation in the API, admin account creation and activation/deactivation, password changes.
- Responsive sidebar, overview dashboard with KPIs and real data aggregation, production comparison, project health, operational alerts and activity.
- 24 database-backed modules with typed schema-driven create, read, update and archive operations, role-aware forms, validation, search, filters, pagination, saved views and permission-protected shared view URLs.
- Customer submission workflows for forecasts, service requests/RMA, warranty claims, spare orders and discussions; staff review and status changes; customer repair quote approval/rejection.
- File upload/download with revision metadata and evidence ZIP packs, including project-scoped related files. Discussion comments and audit history.
- Dynamic notifications for project/milestone delays, low inventory, serious NCRs, expiring certifications, shipment exceptions and engineering change records. Read state is stored per user. Dashboard refreshes every 30 seconds.
- Self-service CSV, Excel (.xlsx) and PDF exports and preview with filters; no email scheduling.
- Gantt-style planned milestone timeline with manually recorded dependencies/critical flags and actual completion markers; quality defect mode chart and exploratory measurement control view with sample Cp/Cpk.
- Real MongoDB storage via Mongoose; no localStorage record store. LocalStorage keeps only the short-lived demo JWT.

### Module map

| Functional area | Modules |
|---|---|
| Program / project tracking | Programs, Projects, Milestones, Stage Gates, Engineering & BOM |
| Production | Sites & Capacity, Work Orders, Line Inspections |
| Quality | NCR & CAPA, Certifications, Audits & Calibration, SPC Measurements |
| Supply chain | Suppliers, Purchase Orders, Inventory, Shipments, Obsolescence & EOL, Forecasts |
| After-sales | RMA & Repairs, Warranty Claims, Spare Parts & Orders |
| Collaboration | Documents, Project Discussions, Knowledge Base |
| Cross-cutting | Dashboard, Reports, Notifications, Search, User Administration, Settings |

### Access policy

- Admin: all internal and customer records, user directory.
- Employee: all operational records, no user administration.
- Customer: only records associated with the user's customer account and marked Customer visibility, in modules that expose customer data. Internal supplier records are restricted. Customers may submit only allowed intake fields in specific modules, comment on accessible projects/documents/discussions, and approve/reject their eligible service quotes. They cannot edit or archive staff records or change tenant identity.
- Code and customer identity are immutable after creation. Archive preserves the original record/history. Staff may set Internal visibility when a record should not be shared.

## Architecture and folder structure

```
FactoryIQ/
├── frontend/
│   ├── src/
│   │   ├── App.jsx          # Login, shell, router, global search
│   │   ├── Dashboard.jsx    # KPIs, charts and module insights
│   │   ├── Records.jsx      # Reusable data tables, CRUD and record details
│   │   ├── Pages.jsx        # Reports, notifications, users and settings
│   │   ├── api.js           # API requests and export helpers
│   │   ├── ui.jsx           # Reusable visual components
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
├── backend/
│   ├── src/
│   │   ├── server.js       # Connection and HTTP startup
│   │   ├── app.js          # Express routes and middleware
│   │   ├── config.js       # Environment variables
│   │   ├── models.js       # Mongoose resource schemas and supporting models
│   │   ├── policy.js       # Customer/RBAC rules and safe field selection
│   │   ├── seed.js         # Idempotent demo database seeder
│   │   └── demoData.js     # Illustrative fixture data
│   ├── .env.example
│   └── package.json
├── shared/modules.js       # Resource and field definitions, validation
├── tests/                  # Offline tests and opt-in API integration test
├── package.json
├── package-lock.json
├── setup.mjs
├── compose.yaml
├── start-dev.bat
└── README.md
```

React calls the Express REST API at /api. Express validates the JWT, loads the active user from MongoDB, checks role and record scope, validates fields, writes the resource through Mongoose and records an audit event. Vite proxies /api to port 5000 in development; the production server serves the API and built frontend from the same origin.

## API reference

All API endpoints except health and login require `Authorization: Bearer <token>`.

| Method | Route | Purpose |
|---|---|---|
| GET | /api/health | Database connectivity |
| POST | /api/auth/login | Sign in with email/password |
| GET | /api/auth/me | Active authenticated user |
| POST | /api/auth/password | Change password |
| GET | /api/dashboard | Scoped module records, notifications and recent audit activity |
| GET | /api/search?q=atlas | Cross-module scoped search |
| GET / POST | /api/records/:module | Resource list / create |
| GET / PUT / DELETE | /api/records/:module/:id | Detail / update / archive |
| GET | /api/records/:module/:id/history | Audit events |
| POST | /api/records/:module/:id/comments | Record discussion |
| POST | /api/records/:module/:id/files | Multipart upload: file, revision |
| GET | /api/records/:module/:id/files/:fileId | Authorized file download |
| GET | /api/records/:module/:id/bundle | Record evidence ZIP; project ZIP includes related evidence |
| POST | /api/records/service-requests/:id/quote-decision | Customer responds to a pending quote |
| GET / POST | /api/views | List / create saved views |
| DELETE | /api/views/:id | Remove saved view |
| POST | /api/notices/read | Mark notification key read |
| GET / POST | /api/users | Admin list / create user |
| PATCH | /api/users/:id | Admin activate/deactivate user |

For example, use `projects`, `work-orders`, `inventory` or `quality-issues` as the module parameter. All IDs are MongoDB ObjectIDs. Most resource modules share `code`, `title`, `customer`, `status`, `visibility`; their particular fields are defined in shared/modules.js.

## Testing

```bash
npm test
npm run build
```

The offline Node test suite checks the 24 resource definitions, every demo fixture against the Mongoose schema, role and tenant policy, customer field restrictions, immutable identifiers, stock and quality validation, and computed statuses.

With MongoDB, the seeded API and demo accounts running, open a separate terminal:

```bash
npm run test:api
```

This optional integration test creates a uniquely named test project, exercises login, CRUD, authorization, customer segregation and audit history, and archives the test record at the end.

Validation performed during delivery: install succeeded; production frontend bundle compiled; 7 offline tests passed. This execution environment could not start the MongoDB binary and did not have a working Chromium installation, so live database/API and visual browser end-to-end checks could not be completed here. Run the above integration checks after setup on your computer.

## Scope and next steps

The original document describes an extensive enterprise portal, so this repository implements a substantial working MVP, not a certified or turnkey manufacturing system. Some enterprise requirements are represented by structured records or prototype workflows:

- ERP/MES/PLM/QMS/WMS connectors need real vendor endpoints, credentials, mapping, event ingestion and reconciliation. This project uses manual inputs and demo fixtures, not connected production systems.
- No native CAD/Gerber rendering, interactive 3D engineering viewers, automatic BOM expansion or visual markup tools; attachments and metadata are supported.
- Dependency and critical-path flags are entered manually. Automated critical-path calculation, schedule optimization and predictive trend models are future enhancements.
- SPC Cp/Cpk is exploratory and not a validated process-control system; advanced Gage R&R, formal control chart rules and regulatory readiness require additional implementation/validation.
- Reports export on demand, with saved views and share links. Automated scheduled exports and email notifications are future work.
- Notifications poll current data, not a live shop-floor event stream. Authorization uses three broad roles and customer segregation; site-level assignment and fine-grained departmental permissions, enterprise SSO and deployment security hardening are future work.
- Current list and dashboard fetches cap each module at 500 active records. Larger-scale deployments need server-side pagination, reporting and aggregation. File uploads are capped at 8 MB and evidence bundles at 100 MB.
- Audit history records actors, actions and changed field names, not a fully immutable regulatory audit log. Record visibility and archive behaviors should be reviewed before deployment.

## Git submission

If a repository was supplied by your evaluator, clone that repository first and copy this project's source files into it, preserving its history. Then:

```bash
git status
git add .
git commit -m "Build FactoryIQ MERN manufacturing portal"
git push
```

Do not commit `node_modules`, `frontend/dist` or `backend/.env`. The included .gitignore excludes them. Commit package-lock.json.

## Troubleshooting

- **MongoDB ECONNREFUSED:** Start the MongoDB server/service. Compass alone is not enough. Verify connection string and port 27017.
- **Invalid JWT_SECRET:** Run `node setup.mjs` or set a random secret of at least 32 characters in backend/.env.
- **Login invalid:** Run `npm run seed` against the same database and use one of the demo accounts listed above.
- **Port already in use:** Stop the process using 5000 or 5173 before starting the app. If changing API ports, update Vite proxy, PORT and WEB_ORIGIN consistently.
- **Package install errors:** Use the recommended Node LTS version, run npm ci from the root and check internet access.
