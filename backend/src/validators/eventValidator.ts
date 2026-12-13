import { EventStatus } from '@prisma/client';
import { z } from 'zod';

export const createEventSchema = z.object({
  eventCode: z
    .string({ required_error: 'Event code is required' })
    .trim()
    .min(2, 'Event code must be at least 2 characters')
    .max(50, 'Event code cannot exceed 50 characters'),
  name: z
    .string({ required_error: 'Event name is required' })
    .trim()
    .min(2, 'Event name must be at least 2 characters')
    .max(150, 'Event name cannot exceed 150 characters'),
  venue: z
    .string({ required_error: 'Venue is required' })
    .trim()
    .min(2, 'Venue must be at least 2 characters')
    .max(150, 'Venue cannot exceed 150 characters'),
  city: z
    .string()
    .trim()
    .min(2, 'City must be at least 2 characters')
    .max(80, 'City cannot exceed 80 characters')
    .optional(),
  category: z
    .string({ required_error: 'Category is required' })
    .trim()
    .min(2, 'Category must be at least 2 characters')
    .max(80, 'Category cannot exceed 80 characters'),
  description: z.string().trim().max(2000).optional(),
  imageUrl: z
    .string()
    .trim()
    .refine(
      (val) => !val || val.startsWith('/') || /^https?:\/\//i.test(val),
      'Image URL must be a valid HTTP(S) URL or relative path',
    )
    .optional()
    .or(z.literal('')),
  dateTime: z.coerce.date({ required_error: 'Event date and time is required' }),
  ticketPrice: z.coerce
    .number({ required_error: 'Ticket price is required' })
    .nonnegative('Ticket price cannot be negative'),
  totalSeats: z.coerce
    .number({ required_error: 'Total seats is required' })
    .int('Total seats must be a whole number')
    .min(1, 'Total seats must be at least 1'),
  status: z.nativeEnum(EventStatus).optional(),
});

export const updateEventSchema = createEventSchema.partial();

export const addSeatsSchema = z.object({
  seats: z.coerce
    .number({ required_error: 'Seats count is required' })
    .int('Seats must be a whole number')
    .min(1, 'Must add at least 1 seat'),
});

export const searchEventsSchema = z.object({
  q: z.string().trim().optional(),
  name: z.string().trim().optional(),
  venue: z.string().trim().optional(),
  city: z.string().trim().optional(),
  category: z.string().trim().optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type SearchEventsInput = z.infer<typeof searchEventsSchema>;
