const ML_BASE_URL = process.env.ML_BASE_URL || "http://127.0.0.1:8000";

export async function getAdaptivePlan(logs, weekStart) {
  const response = await fetch(`${ML_BASE_URL}/recommend`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ logs, week_start: weekStart })
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`ML service failed: ${response.status} ${text}`);
  }

  return response.json();
}
