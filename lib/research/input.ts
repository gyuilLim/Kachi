import { z } from 'zod';
export const repositorySchema = z.string().max(210).regex(/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]+$/).refine(value => !['.', '..'].includes(value.split('/')[1]));
