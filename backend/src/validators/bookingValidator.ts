import { z } from 'zod';

export const bookTicketsSchema = z.object({
  tickets: z
    .number({
      required_error: 'Ticket count is required',
      invalid_type_error: 'Ticket count must be a whole number',
    })
    .int('Ticket count must be a whole number')
    .min(1, 'Ticket count must be at least 1'),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
