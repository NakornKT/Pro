Dental Clinic Management System
A modern dental clinic management system built with React, Node.js, and PostgreSQL.
Prerequisites

Docker
Node.js (for local development without Docker)
npm (comes with Node.js)
PostgreSQL (for local database setup)

Setup Instructions
Using Docker

Clone the repository:
git clone <repository-url>
cd dental-clinic-management


Start the services:
docker-compose up --build

This will start the PostgreSQL database, backend, and frontend services.

Access the application:

Frontend: http://localhost:3000
Backend API: http://localhost:3001


Run Prisma migrations:
docker exec -it <backend-container-id> npx prisma migrate dev



Local Development

Clone the repository:
git clone <repository-url>
cd dental-clinic-management


Setup PostgreSQL:

Install PostgreSQL and create a database named dental_clinic.
Update the backend/.env file with your database credentials:DATABASE_URL="postgresql://user:password@localhost:5432/dental_clinic?schema=public"




Install backend dependencies:
cd backend
npm install
npx prisma migrate dev
npm run dev


Install frontend dependencies:
cd ../frontend
npm install
npm start


Access the application:

Frontend: http://localhost:3000
Backend API: http://localhost:3001



Features

Patients:
Register and manage profile
Book appointments
View appointment status and payment details
Confirm appointments one day in advance


Doctors:
View treatment history
Add treatment details
Record service charges


Staff:
Update appointment statuses
Review doctor treatments


System:
Generate electronic invoices
Manage appointment schedules with notifications
Send confirmation reminders
Generate daily/monthly/yearly financial reports



Notes

The UI uses a white-blue theme with Tailwind CSS for a modern look.
The homepage includes promotions, a map, and patient reviews.
Ensure CORS is properly configured for frontend-backend communication.
# Pro
