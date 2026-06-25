import jwt from 'jsonwebtoken';
import 'dotenv/config';

const JWT_SECRET = process.env.JWT_SECRET;

const extractToken = (req) => {
    const authHeader = req.header('authorization') || req.header('Authorization');

    if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
        return authHeader.slice(7).trim();
    }

    return req.header('x-auth-token');
};

const authMiddleware = (req, res, next) => {
    // Get token from header
    const token = extractToken(req);

    // Check if no token
    if (!token) {
        return res.status(401).json({ message: 'No token, authorization denied' });
    }

    // Verify token
    try {
        // Decode the token using the secret key
        const decoded = jwt.verify(token, JWT_SECRET);

        // Attach the user ID from the token payload to the request object
        // This makes the user's ID available in subsequent route handlers
        req.userId = decoded.userId;
        next(); // Move to the next middleware/route handler
    } catch {
        // If token is not valid, send a 401 (Unauthorized) response
        res.status(401).json({ message: 'Token is not valid' });
    }
};

export default authMiddleware;