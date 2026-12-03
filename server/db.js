
const mysql = require('mysql2');
const fs = require('fs');
const path = require('path');

const isProduction = process.env.NODE_ENV === 'production';

const dbConfig = {
    host: process.env.DB_HOST || (isProduction ? undefined : 'localhost'),
    user: process.env.DB_USER || (isProduction ? undefined : 'root'),
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || (isProduction ? undefined : 'collabai_db'),
    port: Number(process.env.DB_PORT || (isProduction ? 4000 : 3306))
};

// Verify the TiDB server certificate when running in production
if (isProduction) {
    const caPath = path.join(__dirname, 'certs', 'ca.pem');

    dbConfig.ssl = {
        ca: fs.readFileSync(caPath)
    };
}

const db = mysql.createConnection(dbConfig);

db.connect((err) => {
    if (err) {
        console.error('Database connection failed:', err.message);
        return;
    }

    console.log(
        isProduction
            ? 'Connected securely to TiDB Cloud!'
            : 'Connected to local CollabAI MySQL database!'
    );
});

module.exports = db;
