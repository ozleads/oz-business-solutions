export async function postJson(url: string, body: unknown): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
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
  const data = (await response.json().catch(() => null)) as { error?: string } | null;
  if (!response.ok) {
    if (response.status === 401 && typeof window !== "undefined") window.location.href = "/login";
    return { ok: false, error: data?.error || "Could not save that.", status: response.status };
  }
  return { ok: true };
}
