require('dotenv').config();
const db = require('./db');

const sql = `
    SELECT
        id,
        name,
        user_id,
        owner_user_id,
        invitation_status
    FROM team_members
    WHERE owner_user_id = ?
`;

db.query(sql, ['user_3M5aVhU8r3zbrJ0LJPdDUTY6F4N'], (err, rows) => {
    if (err) console.error(err.message);
    else console.table(rows);
    db.end();
});