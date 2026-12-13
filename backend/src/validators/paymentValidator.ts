import { z } from 'zod';

const UPI_REGEX = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,64}$/;

export const createPaymentOrderSchema = z.object({
  bookingId: z.string({ required_error: 'Booking ID is required' }).min(1),
  paymentMethod: z.enum(['UPI_ID', 'UPI_QR', 'GPAY', 'PHONEPE', 'PAYTM', 'RAZORPAY_UPI']),
  upiId: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || UPI_REGEX.test(val), 'Please enter a valid UPI ID (e.g. name@okaxis)'),
});

export const sandboxCallbackSchema = z.object({
  paymentId: z.string({ required_error: 'Payment ID is required' }).min(1),
  outcome: z.enum(['SUCCESS', 'FAILED']).default('SUCCESS'),
});

export const verifyPaymentSchema = z.object({
  paymentId: z.string({ required_error: 'Payment ID is required' }).min(1),
  orderId: z.string({ required_error: 'Order ID is required' }).min(1),
  transactionReference: z.string({ required_error: 'Transaction reference is required' }).min(3),
  signature: z.string({ required_error: 'Payment signature is required' }).min(1),
  outcome: z.enum(['SUCCESS', 'FAILED']).optional().default('SUCCESS'),
});

export type CreatePaymentOrderInput = z.infer<typeof createPaymentOrderSchema>;
export type SandboxCallbackInput = z.infer<typeof sandboxCallbackSchema>;
export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;
