import { z } from "zod";

/** What the model must return. The app decides what happens next: an action is only ever a request. */
export const coachReply = z.object({
  reply: z.string().describe("The answer to the runner. Plain text with short paragraphs. Lines starting with '- ' become a list."),
  refer: z.boolean().describe("True when the runner should be told to see a medical professional."),
  action: z.object({
    type: z.enum(["move", "scale", "make_easy", "rest"]),
    workout: z.string().describe("The session code from the schedule, such as S3."),
    to_date: z.string().nullable().describe("For move: the new date, YYYY-MM-DD. Otherwise null."),
    factor: z.number().nullable().describe("For scale: the share of the distance to keep, 0.4 to 0.9. Otherwise null."),
    title: z.string().describe("A short name for the change, such as 'Move your long run to Saturday'."),
    reason: z.string().describe("One sentence on why it helps."),
  }).nullable().describe("A change to one planned session, or null. Only when the runner asks for one or clearly needs it."),
});
export type CoachReply = z.infer<typeof coachReply>;
export const questionSchema = z.object({ message: z.string().trim().min(1, "Type a question first.").max(2000, "Keep your question under 2,000 characters."), conversationId: z.uuid().nullable() });
export const ACTION_LABEL = { move: "moved a session", scale: "shortened a session", make_easy: "eased a session", rest: "added a rest day" } as const;
