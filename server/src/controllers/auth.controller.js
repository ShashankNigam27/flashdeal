import * as authService from '../services/auth.service.js';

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