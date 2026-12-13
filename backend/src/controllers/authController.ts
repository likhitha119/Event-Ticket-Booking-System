import { Request, Response, NextFunction } from 'express';
import { loginSchema, registerSchema } from '../validators/authValidator';
import { getCurrentUser, loginUser, registerUser } from '../services/authService';

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = registerSchema.parse(req.body);
    const result = await registerUser(parsed);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = loginSchema.parse(req.body);
    const result = await loginUser(parsed);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function me(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await getCurrentUser(req.user!.userId);
    res.status(200).json({ user });
  } catch (error) {
    next(error);
  }
}
