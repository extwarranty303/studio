'use server';
/**
 * @fileOverview This file contains a Genkit flow for finding relevant discussion posts based on user symptoms.
 *
 * - findRelevantDiscussions - A function that takes user symptoms and a list of posts, and returns relevant post IDs.
 * - FindRelevantDiscussionsInput - The input type for the function.
 * - FindRelevantDiscussionsOutput - The return type for the function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'zod';

const PostSchema = z.object({
  id: z.string(),
  title: z.string(),
  content: z.string(),
});

const FindRelevantDiscussionsInputSchema = z.object({
  symptoms: z.array(z.string()).describe("A list of the user's most common symptoms."),
  posts: z.array(PostSchema).describe('A list of all available discussion posts.'),
});
export type FindRelevantDiscussionsInput = z.infer<typeof FindRelevantDiscussionsInputSchema>;

const FindRelevantDiscussionsOutputSchema = z.object({
  relevantPostIds: z.array(z.string()).describe('An array of up to 3 post IDs that are most relevant to the user\'s symptoms.'),
});
export type FindRelevantDiscussionsOutput = z.infer<typeof FindRelevantDiscussionsOutputSchema>;

/**
 * An AI flow that identifies relevant discussion posts based on a user's symptoms.
 * @param {FindRelevantDiscussionsInput} input - The user's symptoms and the list of posts.
 * @returns {Promise<FindRelevantDiscussionsOutput>} A promise that resolves to a list of relevant post IDs.
 */
export async function findRelevantDiscussions(
  input: FindRelevantDiscussionsInput
): Promise<FindRelevantDiscussionsOutput> {
  return findRelevantDiscussionsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'findRelevantDiscussionsPrompt',
  input: {schema: FindRelevantDiscussionsInputSchema},
  output: {schema: FindRelevantDiscussionsOutputSchema},
  prompt: `You are a helpful assistant for a health community forum. Your task is to connect users with relevant discussions based on their symptoms.

  **CRITICAL INSTRUCTIONS**:
  1.  **Analyze and Match**: Read the user's list of symptoms. Then, review the provided list of discussion posts (ID, title, and content).
  2.  **Identify Top Matches**: Identify the 3 posts that are most relevant to the user's symptoms. Look for direct mentions of the symptoms or related concepts in the post titles and content.
  3.  **Return Only IDs**: Your output must be an array containing only the string IDs of the 3 most relevant posts. Do not include titles, summaries, or any other information.

  **User's Symptoms:**
  {{#each symptoms}}
  - {{this}}
  {{/each}}

  **Discussion Posts to Search:**
  {{#each posts}}
  Post ID: {{this.id}}
  Title: {{this.title}}
  Content: {{{this.content}}}
  ---
  {{/each}}

  **Task:**
  Return the IDs of the top 3 most relevant posts based on the symptoms.
  
  Relevant Post IDs:`,
});

const findRelevantDiscussionsFlow = ai.defineFlow(
  {
    name: 'findRelevantDiscussionsFlow',
    inputSchema: FindRelevantDiscussionsInputSchema,
    outputSchema: FindRelevantDiscussionsOutputSchema,
  },
  async input => {
    // Ensure we don't call the AI with empty data.
    if (input.symptoms.length === 0 || input.posts.length === 0) {
      return { relevantPostIds: [] };
    }
    const {output} = await prompt(input);
    return output!;
  }
);
