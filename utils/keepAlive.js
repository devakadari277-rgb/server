const http = require('http');
const https = require('https');

const keepAlive = () => {
    const url = process.env.APP_URL;
    if (!url) {
        console.log('Keep-alive: APP_URL not set. Skipping ping.');
        return;
    }

    // Ping every 14 minutes (840,000 ms)
    setInterval(() => {
        try {
            console.log(`Keep-alive: Pinging ${url}...`);
            const protocol = url.startsWith('https') ? https : http;
            protocol.get(url, (res) => {
                console.log(`Keep-alive: Success! Status Code: ${res.statusCode}`);
            }).on('error', (err) => {
                console.error(`Keep-alive: Ping failed - ${err.message}`);
            });
        } catch (error) {
            console.error(`Keep-alive: Execution failed - ${error.message}`);
        }
    }, 840000); 
};

module.exports = keepAlive;
