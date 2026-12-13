import { Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import {
  createPaymentOrderSchema,
  sandboxCallbackSchema,
  verifyPaymentSchema,
} from '../validators/paymentValidator';
import {
  createPaymentOrder,
  getPaymentStatus,
  simulateSandboxCallback,
  verifyPayment,
} from '../services/paymentService';

export async function createPaymentOrderHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = createPaymentOrderSchema.parse(req.body);
    const result = await createPaymentOrder(req.user!.userId, parsed);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function sandboxCallbackHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = sandboxCallbackSchema.parse(req.body);
    const result = await simulateSandboxCallback(
      req.user!.userId,
      parsed.paymentId,
      parsed.outcome,
    );
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function verifyPaymentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = verifyPaymentSchema.parse(req.body);
    const result = await verifyPayment(req.user!.userId, parsed);
    if (!result.verified) {
      res.status(402).json({
        ...result,
        message: 'UPI payment failed. You can retry payment before your seat hold expires.',
      });
      return;
    }
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function getPaymentStatusHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const payment = await getPaymentStatus(
      req.user!.userId,
      String(req.params.id),
      req.user!.role === Role.ADMIN,
    );
    res.status(200).json({ payment });
  } catch (error) {
    next(error);
  }
}
