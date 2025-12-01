'use server';
/**
 * @fileOverview This file contains a Genkit flow for summarizing an entire discussion thread, including the original post and all its replies.
 *
 * - summarizeDiscussionThread - A function that takes post content and a list of replies, then returns a comprehensive summary.
 * - SummarizeDiscussionThreadInput - The input type for the function.
 * - SummarizeDiscussionThreadOutput - The return type for the function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'zod';

const ReplySchema = z.object({
  username: z.string(),
  content: z.string(),
});

const SummarizeDiscussionThreadInputSchema = z.object({
  title: z.string().describe("The title of the original discussion post."),
  originalPostContent: z.string().describe('The full text content of the original post.'),
  replies: z.array(ReplySchema).describe('An array of all replies to the post.'),
});
export type SummarizeDiscussionThreadInput = z.infer<typeof SummarizeDiscussionThreadInputSchema>;

const SummarizeDiscussionThreadOutputSchema = z.object({
  summary: z.string().describe('A concise, bullet-pointed summary of the entire conversation, capturing key questions, advice given, and overall sentiment.'),
});
export type SummarizeDiscussionThreadOutput = z.infer<typeof SummarizeDiscussionThreadOutputSchema>;


/**
 * An AI flow that generates a summary of an entire discussion thread.
 * @param {SummarizeDiscussionThreadInput} input - The original post and all its replies.
 * @returns {Promise<SummarizeDiscussionThreadOutput>} A promise that resolves to the summary.
 */
export async function summarizeDiscussionThread(
  input: SummarizeDiscussionThreadInput
): Promise<SummarizeDiscussionThreadOutput> {
  return summarizeDiscussionThreadFlow(input);
}


const prompt = ai.definePrompt({
  name: 'summarizeDiscussionThreadPrompt',
  input: {schema: SummarizeDiscussionThreadInputSchema},
  output: {schema: SummarizeDiscussionThreadOutputSchema},
  prompt: `You are a helpful community assistant for a health forum. Your task is to read an entire discussion thread (an original post and all its replies) and create a concise summary.

  **CRITICAL INSTRUCTIONS**:
  1.  **Synthesize the Conversation**: Do not just summarize each reply. Synthesize the key themes. Identify the main questions, the different pieces of advice or experiences shared by repliers, and any conclusions or consensus reached.
  2.  **Structure the Summary**: Use clear, bullet-pointed sections. Suggested sections: "Main Question/Topic", "Key Advice & Experiences Shared", and "Overall Outcome/Sentiment".
  3.  **Remain Neutral and Objective**: Do not add your own opinions. Your summary should reflect the content of the discussion accurately.

  **Original Post Title:** {{title}}
  **Original Post Content:**
  {{{originalPostContent}}}

  ---

  **Replies:**
  {{#each replies}}
  **{{this.username}} said:** {{{this.content}}}
  ---
  {{/each}}

  **Task:**
  Generate a bullet-point summary of the entire conversation above.
  
  Summary:`,
});

const summarizeDiscussionThreadFlow = ai.defineFlow(
  {
    name: 'summarizeDiscussionThreadFlow',
    inputSchema: SummarizeDiscussionThreadInputSchema,
    outputSchema: SummarizeDiscussionThreadOutputSchema,
  },
  async input => {
    // If there are no replies, just summarize the main post.
    if (input.replies.length === 0) {
        const { output } = await ai.generate({
            prompt: `You are a helpful community assistant for a health forum. Your task is to summarize a discussion post to help users quickly understand its main points.

            **CRITICAL INSTRUCTIONS**:
            1.  **Identify Key Information**: Extract the most important information, such as the main question being asked, the primary symptoms or experiences described, and the overall sentiment or goal of the post (e.g., seeking advice, sharing a success story).
            2.  **Use Bullet Points**: Structure the summary using clear, concise bullet points.
            3.  **Remain Neutral**: Do not add your own opinions, advice, or interpretations. Stick to the information provided in the post.

            **Post Title:** ${input.title}
            **Post Content:**
            ${input.originalPostContent}

            **Task:**
            Generate a bullet-point summary of the post above.
            
            Summary:`,
        });
        return { summary: output?.text || "Could not generate summary." };
    }

    const {output} = await prompt(input);
    return output!;
  }
);
