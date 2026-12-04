# CollabAI – AI-Powered Team Collaboration Platform

CollabAI is a full-stack team collaboration platform designed to help teams manage projects, organize tasks, communicate in real time, conduct video meetings, and use AI-powered assistance from one centralized workspace.

## Features

- **Dashboard:** Overview of projects, tasks, and team activity.
- **Authentication:** Secure sign-in and sign-up using Clerk.
- **Project Management:** Create, update, delete, search, and track projects.
- **Task Management:** Create and assign tasks, manage priorities, due dates, and statuses.
- **Kanban Board:** Organize tasks into To Do, In Progress, and Completed.
- **Team Management:** Manage team members and collaboration.
- **Real-Time Chat:** Communicate with team members using Stream Chat.
- **Video Meetings:** Conduct team meetings using Stream Video.
- **AI Assistant:** Get AI-powered assistance using Google's Gemini API.
- **Activity Feed:** Track recent project and task activities.
- **Notifications:** Stay informed about important updates.
- **Settings:** Manage application preferences.

## Technology Stack

### Frontend
- React 19
- TypeScript
- Vite
- Tailwind CSS
- React Router
- Recharts
- Lucide React

### Backend
- Node.js
- Express.js
- MySQL2
- Clerk Express SDK

### Database
- MySQL / MariaDB
- XAMPP for local database management

### Third-Party Integrations
- Clerk – Authentication
- Stream – Real-time chat and video meetings
- Google Gemini – AI assistant

## Project Structure

```text
collabai/
│
├── client/
│   ├── src/
│   │   ├── pages/
│   │   ├── components/
│   │   └── ...
│   ├── public/
│   ├── .env
│   └── package.json
│
├── server/
│   ├── routes/
│   ├── certs/
│   ├── .env
│   ├── db.js
│   ├── index.js
│   └── package.json
│
├── .gitignore
├── package-lock.json
└── README.md
```

## Getting Started

Follow these instructions to run CollabAI locally.

### Prerequisites

Install the following:

- Node.js and npm
- XAMPP
- MySQL / MariaDB
- Git

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd collabai
```

### 2. Set Up the Database

1. Open the XAMPP Control Panel.
2. Start MySQL.
3. Open phpMyAdmin at `http://localhost/phpmyadmin`.
4. Create a database named `collabai_db`.
5. Import your CollabAI database SQL file.

### 3. Configure the Frontend

Create or update `client/.env`:

```env
VITE_CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
```

### 4. Configure the Backend

Create or update `server/.env`:

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
CLERK_INVITATION_REDIRECT_URL=your_invitation_redirect_url

DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=collabai_db
DB_PORT=3306

STREAM_API_KEY=your_stream_api_key
STREAM_API_SECRET=your_stream_api_secret

GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=your_gemini_model
```

Replace placeholders with your own credentials. Never commit `.env` files or expose API secrets publicly.

### 5. Install Dependencies

Open PowerShell in the project root.

Install frontend dependencies:

```powershell
cd client
npm install
```

Install backend dependencies in a second PowerShell window:

```powershell
cd server
npm install
```

### 6. Run the Application

**Start the backend:**

```powershell
cd C:\Users\YOUR_USERNAME\collabai\server
npm run dev
```

Backend:

`http://localhost:5000`

**Start the frontend in another PowerShell window:**

```powershell
cd C:\Users\YOUR_USERNAME\collabai\client
npm run dev
```

Frontend:

`http://localhost:5173`

Open the frontend URL in your browser to use CollabAI.

## Build for Production

To check and build the frontend:

```powershell
cd client
npm run build
```

The production frontend files are generated in the `client/dist` directory.

## Environment Variables and Security

- Keep all API secrets and database credentials in local `.env` files.
- Do not upload `.env` files to GitHub.
- Keep private keys and certificates out of public repositories.
- Use your own Clerk, Stream, and Gemini credentials.
- This project is configured for local development and does not require public hosting.

## Future Improvements

- Enhanced team collaboration tools.
- Additional dashboard analytics.
- Improved notification management.
- Further UI and performance optimization.

## Author

**Nisarga Nagaraj Shetti**

Full Stack Developer

GitHub: [Add your GitHub profile URL]

Portfolio: https://nisarganshetti.vercel.app/

LinkedIn: [Add your LinkedIn profile URL]

---

**CollabAI – Bringing teams together with smarter collaboration.**