"use server";
import { z } from "zod";
import { action, zs, UserError } from "../action";
import { audit } from "../audit";
import { can } from "../auth";
import { channelConfigured } from "../messaging";
import { emailCards } from "../report-shares";
import { EMAIL_BATCH } from "@/lib/report-share";

/** Email a few report cards (PDF attached) to the learners' main parents. The page calls this repeatedly, a few cards at a time. */
export const emailReportCards = action(
  { permission: "communication.send", schema: z.object({ examId: zs.id(), studentIds: zs.ids() }) },
  async ({ examId, studentIds }, user) => {
    if (!can(user, "reportcards.generate")) throw new UserError("You need permission to print report cards.");
    if (!channelConfigured("EMAIL")) throw new UserError("Email is not set up yet (Messages → Connections).");
    if (!studentIds.length || studentIds.length > EMAIL_BATCH) throw new UserError(`Send between 1 and ${EMAIL_BATCH} cards at a time.`);
    const results = await emailCards(examId, studentIds, user);
    const sent = results.filter((r) => r.status === "SENT").length;
    await audit(user.id, "EMAIL_REPORT_CARDS", "Exam", examId, { sent, failed: results.filter((r) => r.status === "FAILED").length, studentIds });
    return { ok: true, message: `${sent} sent.`, data: results };
  },
);
