import { z } from 'zod';
import { SERVICE_CATEGORIES } from '@/types/database';

export const enquirySchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, 'Please enter your full name (at least 2 characters).')
    .max(120, 'Name must be 120 characters or fewer.'),
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address.')
    .max(180, 'Email must be 180 characters or fewer.'),
  phone: z
    .string()
    .trim()
    .min(7, 'Please enter a valid phone number.')
    .max(40, 'Phone number is too long.')
    .regex(/^[+0-9\s()-]{7,40}$/, 'Phone number contains invalid characters.'),
  subject: z
    .string()
    .trim()
    .min(3, 'Please provide a brief subject.')
    .max(200, 'Subject must be 200 characters or fewer.'),
  message: z
    .string()
    .trim()
    .min(10, 'Please enter a message of at least 10 characters.')
    .max(5000, 'Message must be 5,000 characters or fewer.'),
  website: z.string().max(0).optional(), // honeypot anti-spam field
});

export type EnquiryFormValues = z.infer<typeof enquirySchema>;

export const quoteRequestSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, 'Please enter your full name.')
    .max(120, 'Name must be 120 characters or fewer.'),
  company_name: z
    .string()
    .trim()
    .max(150, 'Company name must be 150 characters or fewer.')
    .optional()
    .or(z.literal('')),
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address.')
    .max(180, 'Email is too long.'),
  phone: z
    .string()
    .trim()
    .min(7, 'Please enter a valid phone number.')
    .max(40, 'Phone number is too long.')
    .regex(/^[+0-9\s()-]{7,40}$/, 'Phone number contains invalid characters.'),
  service_id: z.string().uuid().optional().or(z.literal('')),
  service_name: z
    .string()
    .trim()
    .min(2, 'Please select or specify the service required.')
    .max(400),
  project_description: z
    .string()
    .trim()
    .min(15, 'Please describe your project requirements (at least 15 characters).')
    .max(6000, 'Project description must be 6,000 characters or fewer.'),
  estimated_budget: z
    .string()
    .trim()
    .max(100, 'Budget text is too long.')
    .optional()
    .or(z.literal('')),
  preferred_contact_method: z.enum(['phone', 'whatsapp', 'email']),
  preferred_completion_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Please choose a valid date.')
    .optional()
    .or(z.literal('')),
  attachment_path: z.string().max(400).optional().or(z.literal('')),
  attachment_name: z.string().max(240).optional().or(z.literal('')),
  website: z.string().max(0).optional(), // honeypot
});

export type QuoteRequestFormValues = z.infer<typeof quoteRequestSchema>;

export const serviceFormSchema = z.object({
  title: z.string().trim().min(2, 'Title is required').max(150),
  slug: z
    .string()
    .trim()
    .min(2, 'Slug is required')
    .max(150)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens only.'),
  category: z.enum(SERVICE_CATEGORIES as [string, ...string[]]),
  short_description: z.string().trim().min(10, 'Short description is required').max(400),
  full_description: z.string().trim().min(20, 'Full description is required').max(6000),
  image_url: z.string().trim().max(500).optional().or(z.literal('')),
  icon: z.string().trim().min(1).max(60).default('Cpu'),
  features: z.array(z.string().trim().min(1)).default([]),
  benefits: z.array(z.string().trim().min(1)).default([]),
  use_cases: z.array(z.string().trim().min(1)).default([]),
  is_featured: z.boolean().default(false),
  is_published: z.boolean().default(false),
  display_order: z.coerce.number().int().min(0).max(9999).default(0),
  seo_title: z.string().trim().max(160).optional().or(z.literal('')),
  seo_description: z.string().trim().max(320).optional().or(z.literal('')),
});

export const projectFormSchema = z.object({
  title: z.string().trim().min(2, 'Title is required').max(180),
  slug: z
    .string()
    .trim()
    .min(2, 'Slug is required')
    .max(160)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens only.'),
  category: z.enum(SERVICE_CATEGORIES as [string, ...string[]]),
  description: z.string().trim().min(15, 'Description is required').max(6000),
  cover_image: z.string().trim().max(500).optional().or(z.literal('')),
  gallery: z.array(z.string().trim().min(1)).default([]),
  completion_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal('')),
  is_sample: z.boolean().default(false),
  is_featured: z.boolean().default(false),
  is_published: z.boolean().default(false),
});

export const testimonialFormSchema = z.object({
  customer_name: z.string().trim().min(2, 'Customer name is required').max(120),
  company_name: z.string().trim().max(150).optional().or(z.literal('')),
  testimonial: z.string().trim().min(10, 'Testimonial text is required').max(2000),
  rating: z.coerce.number().int().min(1).max(5).default(5),
  image_url: z.string().trim().max(500).optional().or(z.literal('')),
  is_published: z.boolean().default(false),
  display_order: z.coerce.number().int().min(0).max(9999).default(0),
});

export const ALLOWED_QUOTE_ATTACHMENT_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/zip',
];

export const MAX_QUOTE_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_MEDIA_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/svg+xml',
];

export const MAX_MEDIA_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
