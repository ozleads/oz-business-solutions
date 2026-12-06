import { z } from "zod";
import { COMPOSER_TYPES, PACKAGES, REGIONS, STAGES } from "@/lib/labels";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter the email you were given."),
  password: z.string().min(1, "Enter your password."),
});

export const intakeSchema = z.object({
  name: z.string().trim().min(2, "Please tell us your name.").max(120),
  email: z.string().trim().email("Please enter a valid email address.").max(200),
  company: z.string().trim().max(160).optional().default(""),
  region: z.enum(REGIONS, { message: "Choose United States or Canada." }),
  need: z.string().trim().min(1, "Choose the closest match.").max(200),
  message: z.string().trim().min(10, "A sentence or two helps us prepare (10+ characters).").max(5000),
});

export const dealPatchSchema = z
  .object({
    stage: z.enum(STAGES).optional(),
    packageIntent: z.enum(PACKAGES).optional(),
    valueCents: z.number().int().min(0).max(1_000_000_000).optional(),
    ownerUserId: z.string().min(1).nullable().optional(),
    nextStep: z.string().max(500).nullable().optional(),
    lostReason: z.string().max(500).nullable().optional(),
    primaryContactId: z.string().min(1).nullable().optional(),
  })
  .strict();

export const activitySchema = z.object({
  type: z.enum(COMPOSER_TYPES),
  body: z.string().trim().min(1, "Write something before saving.").max(5000),
});

export const notesSchema = z.object({
  notes: z.string().max(5000),
});

export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Check the form and try again.";
}
