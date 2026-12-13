import { Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import { verifyTicketCode } from '../services/ticketService';

export async function verifyTicketHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const isAdmin = req.user?.role === Role.ADMIN;
    const result = await verifyTicketCode(String(req.params.ticketId), isAdmin);
    if (!result.found) {
      res.status(404).json({
        valid: false,
        status: 'NOT_FOUND',
        message: 'Ticket not found',
      });
      return;
    }
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
