# Task Manager Dashboard

A full-stack task management application with CRUD operations, audit logging, and basic authentication.

## Features

- **Task Management**: Create, read, update, and delete tasks with title and description.
- **Audit Logging**: Tracks all changes with color-coded actions (Create: Green, Update: Yellow, Delete: Red).
- **Authentication**: Basic HTTP authentication (username: admin, password: password123).
- **Responsive Design**: Works on desktop, tablet, and mobile devices.
- **Pagination**: Both frontend and backend pagination (5 tasks per page).
- **Search**: Filter tasks by title or description.

## Technology Stack

- **Backend**: Node.js, Express.js, SQLite, express-validator
- **Frontend**: React, Axios
- **Database**: SQLite

## Installation and Setup

1. Clone the repository:
   ```bash
   git clone <repo-url>
   cd task-manager-dashboard
   ```

2. Install backend dependencies:
   ```bash
   cd backend
   npm install
   ```

3. Install frontend dependencies:
   ```bash
   cd ../frontend
   npm install
   ```

4. Start the backend server:
   ```bash
   cd backend
   npm start
   ```

5. Start the frontend (in a new terminal):
   ```bash
   cd frontend
   npm start
   ```

6. Open http://localhost:3000 in your browser.

## API Endpoints

- `GET /api/tasks` - Get paginated tasks with optional search
- `POST /api/tasks` - Create a new task
- `PUT /api/tasks/:id` - Update a task
- `DELETE /api/tasks/:id` - Delete a task
- `GET /api/logs` - Get audit logs

All endpoints require Basic Auth.

## Challenges Faced

Building this application presented several challenges. Integrating SQLite with Express required careful handling of database connections and query parameterization to prevent SQL injection. Implementing audit logging for all CRUD operations demanded consistent tracking of changes, especially for updates where only modified fields are logged. Ensuring responsive design across devices involved CSS media queries and flexible layouts. Managing state in React for modals and pagination added complexity to the frontend logic. Overall, balancing security, usability, and performance was key to delivering a robust full-stack solution.