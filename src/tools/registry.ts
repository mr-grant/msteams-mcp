/**
 * Tool registry - centralised tool management.
 * 
 * All tools are registered here and can be looked up by name.
 */

import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import type { z } from 'zod';
import type { ToolContext, ToolResult } from './index.js';
import { ErrorCode, createError } from '../types/errors.js';

/**
 * Type-erased tool entry for the registry — avoids generic variance issues.
 *
 * Each tool handler accepts the output type of its own schema, so a common
 * registry cannot describe that parameter more precisely than `any`. Input is
 * validated against `schema` in `invokeTool` before the handler is called.
 */
interface RegistryEntry {
  definition: Tool;
  schema: z.ZodTypeAny;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handler: (input: any, ctx: ToolContext) => Promise<ToolResult>;
}

import { searchTools } from './search-tools.js';
import { messageTools } from './message-tools.js';
import { peopleTools } from './people-tools.js';
import { authTools } from './auth-tools.js';
import { meetingTools } from './meeting-tools.js';
import { fileTools } from './file-tools.js';
import { tagTools } from './tag-tools.js';

// ─────────────────────────────────────────────────────────────────────────────
// Registry
// ─────────────────────────────────────────────────────────────────────────────

/** All registered tools (cast to base type for registry). */
const allTools: RegistryEntry[] = [
  ...searchTools,
  ...messageTools,
  ...peopleTools,
  ...authTools,
  ...meetingTools,
  ...fileTools,
  ...tagTools,
];

/** Lookup map for tools by name. */
const toolsByName = new Map<string, RegistryEntry>(
  allTools.map(tool => [tool.definition.name, tool])
);

// ─────────────────────────────────────────────────────────────────────────────
// Public API
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Gets all tool definitions for MCP ListTools.
 */
export function getToolDefinitions(): Tool[] {
  return allTools.map(tool => tool.definition);
}

/**
 * Invokes a tool by name with the given arguments and context.
 */
export async function invokeTool(
  name: string,
  args: unknown,
  ctx: ToolContext
): Promise<ToolResult> {
  const tool = toolsByName.get(name);
  
  if (!tool) {
    return {
      success: false,
      error: createError(ErrorCode.INVALID_INPUT, `Unknown tool: ${name}`, { retryable: false }),
    };
  }

  // Validate input
  const parseResult = tool.schema.safeParse(args);
  if (!parseResult.success) {
    return {
      success: false,
      error: createError(ErrorCode.INVALID_INPUT, `Invalid input: ${parseResult.error.message}`, { retryable: false }),
    };
  }

  // Invoke handler
  return tool.handler(parseResult.data, ctx);
}
