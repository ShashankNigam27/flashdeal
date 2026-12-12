import * as authService from '../services/auth.service.js';
import { ApiError } from '../utils/ApiError.js';
import { findUserById } from '../db/queries/users.js';

export async function register(req, res){
    const {email, password} = req.body;
    const user = await authService.register(email, password);
    res.status(201).json({user});
}

export async function login(req, res){
    const {email, password} = req.body;
    const result = await authService.login(email, password);
    res.status(200).json(result);
}


export async function me(req, res){
    const user = await findUserById(req.user.id);
    if(!user) throw new ApiError(404, 'NOT_FOUND', 'User not found');
    res.json({user});
}
