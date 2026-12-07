import { NextRequest, NextResponse } from "next/server";
import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  tool,
  toUIMessageStream,
  UIMessage,
} from "ai";
import { z } from "zod";
import { requireApiUser } from "@/lib/session";
import { getPrisma } from "@/lib/prisma";
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";
import {
  buildFallbackAssistantReply,
  buildSanitizedFinancialContext,
} from "@/lib/ai/context";
import { getGeminiModel } from "@/lib/ai/model";

export const maxDuration = 60;

export async function GET() {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  const prisma = getPrisma();
  const messages = await prisma.chatMessage.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
    take: 100,
  });

  return NextResponse.json({ messages });
}

export async function DELETE() {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  const prisma = getPrisma();
  await prisma.chatMessage.deleteMany({
    where: { userId: user.id },
  });

  return NextResponse.json({ success: true });
}

function extractLastUserText(messages: UIMessage[]): string {
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  if (!lastUser) return "";
  return lastUser.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join(" ")
    .trim();
}

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  const rlLimit = 30;
  const rl = await checkRateLimit({
    key: `ai-chat:${user.id}`,
    limit: rlLimit,
    windowSeconds: 60,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl, rlLimit);
  }

  try {
    const body = await request.json();
    const uiMessages: UIMessage[] = Array.isArray(body.messages)
      ? body.messages
      : [];

    const userPrompt = extractLastUserText(uiMessages);
    if (!userPrompt) {
      return NextResponse.json(
        { error: "Message text is required" },
        { status: 400 }
      );
    }

    const prisma = getPrisma();
    await prisma.chatMessage.create({
      data: {
        userId: user.id,
        role: "user",
        content: userPrompt.slice(0, 4000),
      },
    });

    const context = await buildSanitizedFinancialContext(
      user.id,
      user.currency
    );

    const model = getGeminiModel();
    const modelMessages = model ? await convertToModelMessages(uiMessages) : [];

    const stream = createUIMessageStream({
      execute: async ({ writer }) => {
        let streamedSuccessfully = false;
        let emittedContent = false;

        if (model) {
          try {
            const instructions = `You are Expense++ AI Financial Assistant, a helpful, concise, privacy-respecting personal finance copilot.
Rules:
1. Only reference the logged-in user's sanitized financial summary provided below. Never invent numbers or claim access to bank credentials.
2. Currency is ${context.currency}. Always format amounts clearly.
3. If the user asks to log/add a transaction (e.g., "I spent 250 on lunch today"), call the \`proposeTransaction\` tool so the user can confirm before saving. Never claim it is already saved before user confirmation.
4. Keep advice practical and specific to the user's spending categories, budgets, and goals.
5. Always end financial advice with a brief note: "Informational only — not professional financial advice."

User Financial Summary (sanitized):
${JSON.stringify(context)}`;

            const result = streamText({
              model,
              instructions,
              messages: modelMessages,
              stopWhen: isStepCount(3),
              tools: {
                proposeTransaction: tool({
                  description:
                    "Propose a new expense or income transaction from natural language for user confirmation before saving.",
                  inputSchema: z.object({
                    title: z.string().min(1).max(160),
                    amount: z.number().positive(),
                    type: z.enum(["expense", "income"]),
                    categoryName: z.string(),
                    date: z.string().describe("YYYY-MM-DD"),
                    paymentMethod: z.string().default("UPI"),
                  }),
                  execute: async (proposal) => {
                    const matchedCat =
                      context.availableCategories.find(
                        (c) =>
                          c.type === proposal.type &&
                          c.name.toLowerCase() ===
                            proposal.categoryName.toLowerCase()
                      ) ??
                      context.availableCategories.find(
                        (c) =>
                          c.type === proposal.type &&
                          c.name.toLowerCase().includes("other")
                      );
                    return {
                      status: "pending_confirmation",
                      ...proposal,
                      categoryId: matchedCat?.id ?? null,
                      categoryName: matchedCat?.name ?? proposal.categoryName,
                    };
                  },
                }),
              },
            });

            const uiStream = toUIMessageStream({ stream: result.stream });
            const reader = uiStream.getReader();
            let assistantText = "";

            while (true) {
              const { done, value: chunk } = await reader.read();
              if (done) break;
              if (chunk.type === "error") {
                if (!emittedContent) {
                  throw new Error(chunk.errorText || "Stream error");
                }
              }
              if (chunk.type === "text-delta") {
                emittedContent = true;
                assistantText += chunk.delta;
              }
              if (chunk.type === "tool-output-available") {
                emittedContent = true;
              }
              writer.write(chunk);
            }

            if (emittedContent) {
              streamedSuccessfully = true;
              if (assistantText.trim()) {
                await prisma.chatMessage.create({
                  data: {
                    userId: user.id,
                    role: "assistant",
                    content: assistantText.trim().slice(0, 8000),
                  },
                });
              }
            }
          } catch (aiErr) {
            console.warn(
              "[AI Chat] Live model stream failed, using deterministic fallback:",
              aiErr
            );
          }
        }

        if (!streamedSuccessfully && !emittedContent) {
          const fallback = buildFallbackAssistantReply(userPrompt, context);
          await prisma.chatMessage.create({
            data: {
              userId: user.id,
              role: "assistant",
              content: fallback.text,
              metadata: fallback.proposedTransaction
                ? { proposedTransaction: fallback.proposedTransaction }
                : undefined,
            },
          });

          writer.write({ type: "start" });
          const textId = `txt_${Date.now()}`;
          writer.write({ type: "text-start", id: textId });
          writer.write({ type: "text-delta", id: textId, delta: fallback.text });
          writer.write({ type: "text-end", id: textId });
          if (fallback.proposedTransaction) {
            writer.write({
              type: "data-proposed-transaction",
              data: fallback.proposedTransaction,
            } as never);
          }
          writer.write({ type: "finish", finishReason: "stop" });
        }
      },
    });

    return createUIMessageStreamResponse({ stream });
  } catch (error) {
    console.error("[AI Chat POST]", error);
    return NextResponse.json(
      { error: "Failed to process chat request" },
      { status: 500 }
    );
  }
}
