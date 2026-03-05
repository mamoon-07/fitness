const API_BASE = import.meta.env.VITE_API_BASE || "/api";

function normalizeError(error) {
  const msg = String(error?.message || error || "Unknown error");
  const isNetworkTypeError = error instanceof TypeError && msg.toLowerCase().includes("fetch failed");
  if (isNetworkTypeError) {
    return "Cannot reach backend API. Start backend-node (`npm run dev`) and refresh.";
  }
  if (msg.toLowerCase().includes("ml service")) {
    return msg;
  }
  if (msg.toLowerCase().includes("fetch failed")) {
    return "ML service is unreachable. Start ml-service (`uvicorn app.main:app --reload --port 8000`) and try again.";
  }
  return msg;
}

async function parseError(response) {
  const text = await response.text();
  try {
    const parsed = JSON.parse(text);
    if (parsed?.error) return parsed.error;
  } catch {
    // keep text fallback
  }
  return text || `Request failed with status ${response.status}`;
}

export async function generatePlan(userId, weekStart, profile) {
  try {
    const response = await fetch(`${API_BASE}/plans/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, weekStart, profile })
    });
    if (!response.ok) {
      const err = new Error(await parseError(response));
      err.fromResponse = true;
      throw err;
    }
    return response.json();
  } catch (error) {
    throw new Error(normalizeError(error));
  }
}

export async function getPlan(userId, weekStart) {
  try {
    const response = await fetch(`${API_BASE}/plans/${userId}/${weekStart}`);
    if (!response.ok) {
      const err = new Error(await parseError(response));
      err.fromResponse = true;
      throw err;
    }
    return response.json();
  } catch (error) {
    throw new Error(normalizeError(error));
  }
}

export async function logWorkout(payload) {
  try {
    const response = await fetch(`${API_BASE}/logs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!response.ok) {
      const err = new Error(await parseError(response));
      err.fromResponse = true;
      throw err;
    }
    return response.json();
  } catch (error) {
    throw new Error(normalizeError(error));
  }
}

export async function movePlanItem(id, date) {
  try {
    const response = await fetch(`${API_BASE}/plan-items/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date })
    });
    if (!response.ok) {
      const err = new Error(await parseError(response));
      err.fromResponse = true;
      throw err;
    }
  } catch (error) {
    throw new Error(normalizeError(error));
  }
}

export async function deletePlanItem(id) {
  try {
    const response = await fetch(`${API_BASE}/plan-items/${id}`, { method: "DELETE" });
    if (!response.ok) {
      const err = new Error(await parseError(response));
      err.fromResponse = true;
      throw err;
    }
  } catch (error) {
    throw new Error(normalizeError(error));
  }
}

export async function getProfile(userId) {
  try {
    const response = await fetch(`${API_BASE}/profiles/${userId}`);
    if (!response.ok) {
      const err = new Error(await parseError(response));
      err.fromResponse = true;
      throw err;
    }
    return response.json();
  } catch (error) {
    throw new Error(normalizeError(error));
  }
}

export async function getCompletedDays(userId, weekStart) {
  try {
    const response = await fetch(`${API_BASE}/plans/${userId}/${weekStart}/completed-days`);
    if (!response.ok) {
      const err = new Error(await parseError(response));
      err.fromResponse = true;
      throw err;
    }
    return response.json();
  } catch (error) {
    throw new Error(normalizeError(error));
  }
}

export async function markDayDone(userId, weekStart, date) {
  try {
    const response = await fetch(`${API_BASE}/plans/${userId}/${weekStart}/${date}/done`, { method: "POST" });
    if (!response.ok) {
      const err = new Error(await parseError(response));
      err.fromResponse = true;
      throw err;
    }
    return response.json();
  } catch (error) {
    throw new Error(normalizeError(error));
  }
}

export async function skipDayToWeekend(userId, weekStart, date) {
  try {
    const response = await fetch(`${API_BASE}/plans/${userId}/${weekStart}/${date}/skip`, { method: "POST" });
    if (!response.ok) {
      const err = new Error(await parseError(response));
      err.fromResponse = true;
      throw err;
    }
    return response.json();
  } catch (error) {
    throw new Error(normalizeError(error));
  }
}
