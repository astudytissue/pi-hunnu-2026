/**
 * Session Files extension.
 *
 * Adds /session-files: list files successfully read, edited, or written in the
 * current session branch. This is a read-only view of the session log; it does
 * not call the model, append entries, or modify files.
 */

import { isAbsolute, relative, resolve } from "node:path";
import type { ExtensionAPI, SessionEntry } from "@earendil-works/pi-coding-agent";

type FileOperation = "read" | "edit" | "write";

interface FileCounts {
	path: string;
	read: number;
	edit: number;
	write: number;
}

interface PendingCall {
	operation: FileOperation;
	path: string;
}

function isFileOperation(name: string): name is FileOperation {
	return name === "read" || name === "edit" || name === "write";
}

function extractPath(args: unknown): string | undefined {
	if (args === null || typeof args !== "object" || !("path" in args)) return undefined;
	const value = (args as { path?: unknown }).path;
	return typeof value === "string" ? value : undefined;
}

function displayPath(cwd: string, absolutePath: string): string {
	const rel = relative(cwd, absolutePath);
	if (rel === "") return ".";
	if (rel.startsWith("..") || isAbsolute(rel)) return absolutePath.replaceAll("\\", "/");
	return rel.replaceAll("\\", "/");
}

function summarizeFiles(branch: SessionEntry[], cwd: string): FileCounts[] {
	const pending = new Map<string, PendingCall>();
	const succeeded = new Set<string>();

	for (const entry of branch) {
		if (entry.type !== "message") continue;
		const message = entry.message;

		if (message.role === "assistant") {
			for (const block of message.content) {
				if (block.type !== "toolCall" || !isFileOperation(block.name)) continue;
				const path = extractPath(block.arguments);
				if (path === undefined) continue;
				pending.set(block.id, { operation: block.name, path });
			}
		} else if (message.role === "toolResult" && !message.isError) {
			succeeded.add(message.toolCallId);
		}
	}

	const files = new Map<string, FileCounts>();
	for (const [toolCallId, call] of pending) {
		if (!succeeded.has(toolCallId)) continue;
		const absolutePath = resolve(cwd, call.path);
		const key = process.platform === "win32" ? absolutePath.toLowerCase() : absolutePath;
		let counts = files.get(key);
		if (counts === undefined) {
			counts = { path: displayPath(cwd, absolutePath), read: 0, edit: 0, write: 0 };
			files.set(key, counts);
		}
		counts[call.operation] += 1;
	}

	return [...files.values()].sort((a, b) => a.path.localeCompare(b.path));
}

export default function sessionFilesExtension(pi: ExtensionAPI) {
	pi.registerCommand("session-files", {
		description: "List files successfully read, edited, or written in this session branch",
		handler: async (_args, ctx) => {
			const files = summarizeFiles(ctx.sessionManager.getBranch(), ctx.sessionManager.getCwd());
			if (files.length === 0) {
				ctx.ui.notify("No successful read/edit/write file operations in this session branch.", "info");
				return;
			}

			const lines = files.map((file) => {
				const operations: string[] = [];
				if (file.read > 0) operations.push(`read×${file.read}`);
				if (file.edit > 0) operations.push(`edit×${file.edit}`);
				if (file.write > 0) operations.push(`write×${file.write}`);
				return `${file.path} — ${operations.join(", ")}`;
			});
			ctx.ui.notify(`Files touched in this session branch (${files.length}):\n${lines.join("\n")}`, "info");
		},
	});
}
