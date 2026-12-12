import {Router} from 'express';
import { z } from 'zod';
import * as authController from '../controllers/auth.controller.js';
import { validate } from '../middlewares/validate.js';

//valid register/login looks like this
const credentialsSchema = z.object({
    email: z.email(),
    password: z.string().min(8).max(72),
});

//Router app
export const authRouter = Router();

authRouter.post('/register', validate(credentialsSchema), authController.register);
authRouter.post('/login', validate(credentialsSchema), authController.login );

