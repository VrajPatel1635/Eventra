import { Router } from 'express';
import { authController } from '../controllers/auth.js';
import { validate } from '../middlewares/validate.middleware.js';
import { registerSchema } from '../schemas/auth.js';

const router = Router();

router.post('/register', validate({ body: registerSchema }), authController.register);

export default router;

