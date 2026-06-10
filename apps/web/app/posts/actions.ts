"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { toggleWatchComments } from "../../lib/posts";

function readString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function redirectWithMessage(path: string, message: string, tone: "success" | "error") {
  const target = `${path}${path.includes("?") ? "&" : "?"}notice=${encodeURIComponent(message)}&tone=${tone}`;
  redirect(target as never);
}

async function triggerManualCommentCollect(postId: number) {
  const collectorBaseUrl = process.env.COLLECTOR_BASE_URL ?? "http://collector:8080";
  const response = await fetch(`${collectorBaseUrl}/collect-comments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ post_id: postId }),
    cache: "no-store",
  });

  const payload = (await response.json()) as {
    error?: string;
    comments_found?: number;
    comments_saved?: number;
  };

  if (!response.ok) {
    throw new Error(payload.error ?? "Manual comment collection failed.");
  }

  return payload;
}

export async function toggleWatchCommentsAction(formData: FormData) {
  const postId = Number(readString(formData, "postId"));
  const returnPath = readString(formData, "returnPath") || "/posts";
  let message = "Watch mode updated.";

  try {
    if (!Number.isInteger(postId) || postId <= 0) {
      throw new Error("Invalid collected post id.");
    }

    const isWatching = await toggleWatchComments(postId);
    message = isWatching ? "Watch mode enabled for this post." : "Watch mode disabled for this post.";
  } catch (error) {
    redirectWithMessage(
      returnPath,
      error instanceof Error ? error.message : "Unable to update watch mode.",
      "error",
    );
  }

  revalidatePath("/posts");
  revalidatePath(`/posts/${postId}`);
  redirectWithMessage(returnPath, message, "success");
}

export async function collectWatchedCommentsAction(formData: FormData) {
  const postId = Number(readString(formData, "postId"));
  const returnPath = readString(formData, "returnPath") || `/posts/${postId}`;
  let message = "Comment collection completed.";

  try {
    if (!Number.isInteger(postId) || postId <= 0) {
      throw new Error("Invalid collected post id.");
    }

    const result = await triggerManualCommentCollect(postId);
    message = `Collected ${result.comments_saved ?? 0} comments (${result.comments_found ?? 0} found).`;
  } catch (error) {
    redirectWithMessage(
      returnPath,
      error instanceof Error ? error.message : "Unable to collect comments for this post.",
      "error",
    );
  }

  revalidatePath("/posts");
  revalidatePath(`/posts/${postId}`);
  redirectWithMessage(returnPath, message, "success");
}
