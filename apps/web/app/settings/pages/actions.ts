"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  createMonitoredPage,
  deleteMonitoredPage,
  toggleMonitoredPage,
  updateMonitoredPage,
} from "../../../lib/monitored-pages";

function readString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function normalizeFacebookUrl(pageUrl: string) {
  const normalized = pageUrl.trim().replace(/\/+$/, "");

  let parsed: URL;

  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error("Page URL must be a valid URL.");
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname.includes("facebook.com") && !hostname.includes("fb.com")) {
    throw new Error("Page URL must point to a Facebook public page.");
  }

  return normalized;
}

function redirectWithMessage(message: string, tone: "success" | "error") {
  redirect(`/settings/pages?notice=${encodeURIComponent(message)}&tone=${tone}`);
}

async function triggerManualCollect(pageId: number) {
  const collectorBaseUrl = process.env.COLLECTOR_BASE_URL ?? "http://collector:8080";
  const response = await fetch(`${collectorBaseUrl}/collect`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ page_id: pageId }),
    cache: "no-store",
  });

  const payload = (await response.json()) as {
    error?: string;
    page_name?: string;
    posts_found?: number;
    posts_saved?: number;
  };

  if (!response.ok) {
    throw new Error(payload.error ?? "Manual collection failed.");
  }

  return payload;
}

export async function addMonitoredPage(formData: FormData) {
  const pageName = readString(formData, "pageName");
  const pageUrl = readString(formData, "pageUrl");
  const pageCategory = readString(formData, "pageCategory");
  const province = readString(formData, "province");

  try {
    const normalizedPageUrl = normalizeFacebookUrl(pageUrl);

    if (!pageName || !normalizedPageUrl) {
      throw new Error("Page name and page URL are required.");
    }

    await createMonitoredPage({
      pageName,
      pageUrl: normalizedPageUrl,
      pageCategory,
      province,
    });
  } catch (error) {
    redirectWithMessage(
      error instanceof Error ? error.message : "Unable to add monitored page.",
      "error",
    );
  }

  revalidatePath("/");
  revalidatePath("/settings/pages");
  redirectWithMessage("Monitored page added.", "success");
}

export async function toggleMonitoredPageAction(formData: FormData) {
  const idValue = readString(formData, "id");
  const id = Number(idValue);

  if (!Number.isInteger(id) || id <= 0) {
    throw new Error("Invalid monitored page id.");
  }

  try {
    await toggleMonitoredPage(id);
  } catch (error) {
    redirectWithMessage(
      error instanceof Error ? error.message : "Unable to update monitored page status.",
      "error",
    );
  }

  revalidatePath("/");
  revalidatePath("/settings/pages");
  redirectWithMessage("Monitored page status updated.", "success");
}

export async function updateMonitoredPageAction(formData: FormData) {
  const id = Number(readString(formData, "id"));
  const pageName = readString(formData, "pageName");
  const pageUrl = readString(formData, "pageUrl");
  const pageCategory = readString(formData, "pageCategory");
  const province = readString(formData, "province");

  try {
    const normalizedPageUrl = normalizeFacebookUrl(pageUrl);

    if (!Number.isInteger(id) || id <= 0) {
      throw new Error("Invalid monitored page id.");
    }

    if (!pageName || !normalizedPageUrl) {
      throw new Error("Page name and page URL are required.");
    }

    await updateMonitoredPage({
      id,
      pageName,
      pageUrl: normalizedPageUrl,
      pageCategory,
      province,
    });
  } catch (error) {
    redirectWithMessage(
      error instanceof Error ? error.message : "Unable to update monitored page.",
      "error",
    );
  }

  revalidatePath("/");
  revalidatePath("/settings/pages");
  redirectWithMessage("Monitored page updated.", "success");
}

export async function deleteMonitoredPageAction(formData: FormData) {
  const id = Number(readString(formData, "id"));

  try {
    if (!Number.isInteger(id) || id <= 0) {
      throw new Error("Invalid monitored page id.");
    }

    await deleteMonitoredPage(id);
  } catch (error) {
    redirectWithMessage(
      error instanceof Error ? error.message : "Unable to delete monitored page.",
      "error",
    );
  }

  revalidatePath("/");
  revalidatePath("/settings/pages");
  redirectWithMessage("Monitored page deleted.", "success");
}

export async function collectMonitoredPageAction(formData: FormData) {
  const id = Number(readString(formData, "id"));
  let message = "Manual collection completed.";

  try {
    if (!Number.isInteger(id) || id <= 0) {
      throw new Error("Invalid monitored page id.");
    }

    const result = await triggerManualCollect(id);
    message = `Collected ${result.posts_saved ?? 0} posts from ${result.page_name ?? "page"} (${result.posts_found ?? 0} found).`;
  } catch (error) {
    redirectWithMessage(
      error instanceof Error ? error.message : "Unable to collect posts from this page.",
      "error",
    );
  }

  revalidatePath("/");
  revalidatePath("/settings/pages");
  redirectWithMessage(message, "success");
}
