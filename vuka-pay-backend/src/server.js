import { startServer } from './app.js';

const main = async () => {
    try {
        await startServer();
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
};

main();