import { ApiError } from "../utils/ApiError.js";
import { env } from "../config/env.js";
import jwt from 'jsonwebtoken';

export function requireAuth(req, res, next){
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');

    if(scheme !=='Bearer' || !token){
        throw new ApiError(401, 'UNAUTHENTICATED', 'Missing or invalid token');

    }

    try {
        const payload = jwt.verify(token, env.JWT_SECRET);
        req.user = {id: payload.sub, role: payload.role};
        next();
    } catch (error) {
        throw new ApiError(401, 'UNAUTHENTICATED', 'Missing or invalid token');
    }
}

export function requireRole(role){
    return (req, res, next) => {
        if(req.user.role !== role){
            throw new ApiError(403, 'FORBIDDEN', 'You do not have access to the resource');
        }
        next();
    };
}