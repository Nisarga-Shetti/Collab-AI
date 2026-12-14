const cron = require('node-cron');
const db = require('../db');

const TIME_ZONE = 'Asia/Kolkata';

// Find the current date in India (YYYY-MM-DD).
function getIndiaDate(offsetDays = 0) {
    const now = new Date();

    const indiaDate = new Intl.DateTimeFormat('en-CA', {
        timeZone: TIME_ZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(now);

    const date = new Date(`${indiaDate}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + offsetDays);

    return date.toISOString().slice(0, 10);
}

function sendReminder(task, userId, reminderType, title, message) {
    const today = getIndiaDate();

    const insertLog = `
        INSERT IGNORE INTO task_reminder_logs
        (task_id, user_id, reminder_type, reminder_date)
        VALUES (?, ?, ?, ?)
    `;

    db.query(
        insertLog,
        [task.id, userId, reminderType, today],
        (logError, result) => {
            if (logError) {
                console.error('Reminder log error:', logError.message);
                return;
            }

            // A duplicate reminder was already recorded.
            if (result.affectedRows === 0) return;

            const notificationSql = `
                INSERT INTO notifications
                (user_id, project_id, task_id, title, message, type)
                VALUES (?, ?, ?, ?, ?, ?)
            `;

            db.query(
                notificationSql,
                [
                    userId,
                    task.project_id,
                    task.id,
                    title,
                    message,
                    'task_reminder',
                ],
                (notificationError) => {
                    if (notificationError) {
                        console.error(
                            'Reminder notification error:',
                            notificationError.message
                        );

                        // Allow the reminder to be retried.
                        db.query(
                            `DELETE FROM task_reminder_logs
                             WHERE task_id = ?
                               AND user_id = ?
                               AND reminder_type = ?
                               AND reminder_date = ?`,
                            [task.id, userId, reminderType, today]
                        );
                    }
                }
            );
        }
    );
}

function runTaskReminders() {
    console.log('Checking CollabAI task deadlines...');

    const today = getIndiaDate();
    const tomorrow = getIndiaDate(1);

    const taskSql = `
        SELECT
            tasks.id,
            tasks.project_id,
            tasks.title,
            tasks.assigned_to,
            DATE_FORMAT(tasks.due_date, '%Y-%m-%d') AS due_date,
            tasks.status,
            projects.user_id AS owner_user_id,
            assignees.user_id AS assignee_user_id
        FROM tasks
        INNER JOIN projects
            ON projects.id = tasks.project_id
        LEFT JOIN team_members AS assignees
            ON assignees.owner_user_id = projects.user_id
            AND assignees.name = tasks.assigned_to
            AND assignees.invitation_status = 'accepted'
            AND assignees.user_id IS NOT NULL
        WHERE tasks.due_date IS NOT NULL
          AND (tasks.status IS NULL OR tasks.status <> 'Completed')
          AND tasks.due_date <= ?
    `;

    db.query(taskSql, [tomorrow], (error, tasks) => {
        if (error) {
            console.error('Task reminder check failed:', error.message);
            return;
        }

        tasks.forEach((task) => {
            const dueDate = String(task.due_date).slice(0, 10);

            // No accepted assignee: do not send employee reminders.
            if (task.assignee_user_id) {
                if (dueDate === tomorrow) {
                    sendReminder(
                        task,
                        task.assignee_user_id,
                        'due_tomorrow',
                        'Task Due Tomorrow',
                        `Your task "${task.title}" is due tomorrow.`
                    );
                } else if (dueDate === today) {
                    sendReminder(
                        task,
                        task.assignee_user_id,
                        'due_today',
                        'Task Due Today',
                        `Your task "${task.title}" is due today.`
                    );
                } else if (dueDate < today) {
                    sendReminder(
                        task,
                        task.assignee_user_id,
                        'overdue',
                        'Task Overdue',
                        `Your task "${task.title}" is overdue. Please update its status.`
                    );
                }
            }

            // Notify the project owner about overdue tasks.
            if (dueDate < today && task.owner_user_id) {
                sendReminder(
                    task,
                    task.owner_user_id,
                    'owner_overdue',
                    'Overdue Project Task',
                    `The task "${task.title}" is overdue.`
                );
            }
        });

        console.log(`Task reminder check completed. Tasks checked: ${tasks.length}`);
    });
}

// Run every day at 9:00 AM India time.
cron.schedule(
    '0 9 * * *',
    runTaskReminders,
    { timezone: TIME_ZONE }
);

console.log('Task reminder scheduler initialized.');

module.exports = {
    runTaskReminders,
};
