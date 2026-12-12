import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { findUserByEmail, createUser } from '../db/queries/users.js';
import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';

function signToken(user){
    return jwt.sign(
        {sub:user.id, role:user.role},
        env.JWT_SECRET,
        {expiresIn: env.JWT_EXPIRES_IN}
    );
}

export async function register(email, password){
    const normalizedEmail = email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(password, 10);

    try {
        return await createUser({email: normalizedEmail, passwordHash});
    } catch (error) {
        if(error.code === '23505'){
            throw new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');

        }
        throw error; //let error handler handle this
    }
}

export async function login(email, password){
    const user = await findUserByEmail(email.trim().toLowerCase());
    const invalid = new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid Email or Password');
    if(!user) throw invalid;

    const ok = await bcrypt.compare(password, user.password_hash);
    if(!ok) throw invalid;

    const token = signToken(user);
    return {
        token,
        user : {id: user.id, email: user.email, role:user.role},
    };
}