export async function postJson(
  url: string,
  body: unknown,
  options?: { loginPath?: string },
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; error: string; status: number }> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, error: "The desk could not be reached.", status: 0 };
  }
  const data = (await response.json().catch(() => null)) as ({ error?: string } & Record<string, unknown>) | null;
  if (!response.ok) {
    if (response.status === 401 && typeof window !== "undefined") {
      window.location.href = options?.loginPath ?? "/login";
    }
    return { ok: false, error: data?.error || "Could not save that.", status: response.status };
  }
  return { ok: true, data: data ?? {} };
}
