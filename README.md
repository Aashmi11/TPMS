# Training and Placement Management System (TPMS)

React, Vite, Tailwind CSS, Express, MongoDB and Mongoose, with Admin, Student and Company dashboards.

## Attribution

Based on [Training-and-Placement-Management-System-TPMS-](https://github.com/akshatvishal/Training-and-Placement-Management-System-TPMS-)
by Akshat Vishal and Anirudh Gautam, whose README states the MIT License. Their commits are kept in this repository's history.
Changes here: local file storage instead of Cloudinary, database-driven dashboards, placement management,
stricter authentication and authorization, demo data, setup scripts and API tests.

## Run it

Needs Node.js 20.19+ or 22.12+ and a MongoDB database. On Windows, use `SETUP.bat` and then `START.bat`, or:

    npm run setup
    npm start

- `npm run setup` asks for your MongoDB connection string, writes `backend/.env` and adds the demo data.
- `npm start` runs the frontend at http://localhost:5173 and the backend at http://localhost:5000/api.
- `npm test` checks every API endpoint with curl, then deletes the records it created.
- `npm run build` builds the frontend.

## Hosting

`render.yaml` describes one free Render web service that serves the website and the API. Every push to `main` redeploys it.
It needs `MONGO_URI`; Render generates `JWT_SECRET` and `ADMIN_PASSWORD`. Uploads are kept in MongoDB there
(`UPLOAD_STORAGE=mongodb`), because the free disk is wiped on every restart.

Demo accounts are `admin@tpms.test`, `student@tpms.test` and `company@tpms.test`. Their password is in
`backend/src/seed.js`. Setting `ADMIN_PASSWORD` replaces the admin's. Delete the other demo accounts before real use.

Local uploads are stored in `backend/uploads`. Neither that folder nor any `.env` file is committed.
