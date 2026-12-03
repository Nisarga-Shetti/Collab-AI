
const mysql = require('mysql2');

const isProduction = process.env.NODE_ENV === 'production';

const db = mysql.createConnection({
    host: process.env.DB_HOST || (isProduction ? undefined : 'localhost'),
    user: process.env.DB_USER || (isProduction ? undefined : 'root'),
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || (isProduction ? undefined : 'collabai_db'),
    port: Number(process.env.DB_PORT || 3306)
});

db.connect((err) => {
    if (err) {
        console.error('Database connection failed:', err.message);
        return;
    }

    console.log('Connected to CollabAI MySQL database!');
});

module.exports = db;
