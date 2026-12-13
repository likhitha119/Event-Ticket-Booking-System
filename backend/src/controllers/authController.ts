import { Request, Response, NextFunction } from 'express';
import { registerSchema } from '../validators/authValidator';
import { registerUser } from '../services/authService';

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = registerSchema.parse(req.body);
    const result = await registerUser(parsed);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}
