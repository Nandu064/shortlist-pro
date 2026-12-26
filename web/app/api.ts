export async function api(path: string, method = "GET", data?: unknown) {
  const form = data instanceof FormData;
  const res = await fetch("/api/" + path, {
    method,
    headers: {
      "x-shortlist": "1",
      ...(!form ? { "Content-Type": "application/json" } : {}),
    },
    body: form ? data : JSON.stringify(data),
    cache: "no-store",
  });
  const value = await res.json().catch(() => null);
  if (!res.ok)
    throw Error(
      typeof value?.detail === "string"
        ? value.detail
        : value?.detail?.[0]?.msg?.replace("Value error, ", "") ||
            "Request failed. Check the API and try again.",
    );
  return value;
}
