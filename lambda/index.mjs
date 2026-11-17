import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  ScanCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
  DeleteCommand,
} from "@aws-sdk/lib-dynamodb";
import { randomUUID } from "crypto";

const client = new DynamoDBClient({ region: process.env.AWS_REGION ?? "us-east-1" });
const db = DynamoDBDocumentClient.from(client);

const USERS_TABLE     = process.env.USERS_TABLE;
const TASKS_TABLE     = process.env.TASKS_TABLE;
const AZURE_TENANT_ID = process.env.AZURE_TENANT_ID;
const AZURE_CLIENT_ID = process.env.AZURE_CLIENT_ID;
const AZURE_CLIENT_SECRET = process.env.AZURE_CLIENT_SECRET;
const MAIL_SENDER     = process.env.MAIL_SENDER;
const DEFAULT_YEAR    = 2026;
const SETTING_PREFIX  = "setting#";

function isValidYear(y) {
  return Number.isInteger(y) && y >= 2000 && y <= 2100;
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type,Authorization",
  "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
};

function response(statusCode, body) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS },
    body: JSON.stringify(body),
  };
}

// ── Email helpers ─────────────────────────────────────────────────────────────

function escHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function sendEmail(toRecipients, subject, htmlBody, ccRecipients) {
  // Obtain OAuth2 token via client_credentials grant
  const tokenRes = await fetch(
    `https://login.microsoftonline.com/${AZURE_TENANT_ID}/oauth2/v2.0/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: AZURE_CLIENT_ID,
        client_secret: AZURE_CLIENT_SECRET,
        scope: "https://graph.microsoft.com/.default",
      }),
    }
  );
  if (!tokenRes.ok) {
    throw new Error(`Token request failed: ${tokenRes.status} ${await tokenRes.text()}`);
  }
  const { access_token } = await tokenRes.json();

  // Send via Microsoft Graph sendMail
  const message = {
    subject,
    body: { contentType: "HTML", content: htmlBody },
    from: { emailAddress: { address: MAIL_SENDER, name: "PDC Operations" } },
    toRecipients: toRecipients.map(r => ({
      emailAddress: { address: r.email, name: r.name },
    })),
  };

  if ((ccRecipients || []).length > 0) {
    message.ccRecipients = ccRecipients.map(r => ({
      emailAddress: { address: r.email, name: r.name },
    }));
  }

  const mailRes = await fetch(
    `https://graph.microsoft.com/v1.0/users/${MAIL_SENDER}/sendMail`,
    {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message,
        saveToSentItems: false,
      }),
    }
  );
  if (!mailRes.ok) {
    throw new Error(`Graph sendMail failed: ${mailRes.status} ${await mailRes.text()}`);
  }
}

function buildAssignmentEmailHtml(task, assigneeName) {
  const phaseColors = {
    P: { bg: "#C2622D", label: "Plan" },
    D: { bg: "#2E6FA3", label: "Deliver" },
    C: { bg: "#3A7D5B", label: "Close" },
  };
  const pc = phaseColors[task.phase] || phaseColors.D;
  const phaseLabel = pc.label;
  const phaseColor = pc.bg;
  const dueDateStr = task.dueDate
    ? new Date(task.dueDate + "T00:00:00").toLocaleDateString("en-GB", {
        day: "2-digit", month: "long", year: "numeric",
      })
    : "Not set";

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#F1F5F9;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F1F5F9;padding:32px 16px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);max-width:560px;width:100%;">
        <tr>
          <td style="background:${pc.bg};padding:24px 32px;">
            <p style="margin:0;font-size:11px;color:rgba(255,255,255,0.6);letter-spacing:0.1em;text-transform:uppercase;font-weight:600;">NEXT Education Group</p>
            <h1 style="margin:6px 0 0;font-size:20px;font-weight:700;color:#ffffff;">PDC Operations Manual</h1>
          </td>
        </tr>
        <tr>
          <td style="padding:32px;">
            <p style="margin:0 0 8px;font-size:15px;color:#1E293B;">Hi ${escHtml(assigneeName)},</p>
            <p style="margin:0 0 24px;font-size:15px;color:#475569;line-height:1.6;">
              A new task has been assigned to you in the PDC Operations Manual.
            </p>
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;margin-bottom:24px;">
              <tr>
                <td style="padding:20px 24px;">
                  <p style="margin:0 0 4px;">
                    <span style="display:inline-block;padding:2px 10px;border-radius:9999px;font-size:11px;font-weight:700;background:${phaseColor}22;color:${phaseColor};border:1px solid ${phaseColor}44;">${escHtml(phaseLabel)} &middot; Week ${escHtml(String(task.weekNumber))}, ${escHtml(String(task.year ?? DEFAULT_YEAR))}</span>
                  </p>
                  <h2 style="margin:10px 0 0;font-size:17px;font-weight:700;color:#0C4A6E;">${escHtml(task.title)}</h2>
                  ${task.description ? `<p style="margin:8px 0 0;font-size:14px;color:#64748B;line-height:1.6;">${escHtml(task.description)}</p>` : ""}
                  <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;border-top:1px solid #E2E8F0;padding-top:16px;">
                    <tr>
                      <td style="font-size:12px;color:#94A3B8;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;padding-bottom:4px;">Due Date</td>
                    </tr>
                    <tr>
                      <td style="font-size:14px;color:#1E293B;font-weight:600;">${escHtml(dueDateStr)}</td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
            <div style="text-align: center; margin: 24px 0;">
              <a href="https://pdc.nexteducationgroup.com"
                 style="background: #0C4A6E; color: white; padding: 12px 28px;
                        border-radius: 6px; text-decoration: none;
                        font-weight: 600; font-size: 14px;
                        display: inline-block;">
                Open PDC Manual
              </a>
            </div>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 32px;background:#F8FAFC;border-top:1px solid #E2E8F0;">
            <p style="margin:0;font-size:13px;color:#475569;font-weight:600;">PDC Operations Team</p>
            <p style="margin:4px 0 0;font-size:11px;color:#94A3B8;">NEXT Education Group &middot; This is an automated notification, please do not reply.</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function buildReminderEmailHtml(task, assigneeName, type) {
  const phaseColors = {
    P: { bg: "#C2622D", label: "Plan" },
    D: { bg: "#2E6FA3", label: "Deliver" },
    C: { bg: "#3A7D5B", label: "Close" },
  };
  const pc = phaseColors[task.phase] || phaseColors.D;
  const phaseColor = pc.bg;
  const dueDateStr = task.dueDate
    ? new Date(task.dueDate + "T00:00:00").toLocaleDateString("en-GB", {
        day: "2-digit", month: "long", year: "numeric",
      })
    : "Not set";

  const subject = type === "2day"
    ? `Reminder: '${task.title}' is due in 2 days`
    : `Due Today: '${task.title}'`;
  const message = type === "2day"
    ? "This is a reminder that the following task is due in 2 days."
    : "The following task is due today and has not been completed yet.";

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#F1F5F9;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F1F5F9;padding:32px 16px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);max-width:560px;width:100%;">
        <tr>
          <td style="background:${pc.bg};padding:24px 32px;">
            <p style="margin:0;font-size:11px;color:rgba(255,255,255,0.6);letter-spacing:0.1em;text-transform:uppercase;font-weight:600;">NEXT Education Group</p>
            <h1 style="margin:6px 0 0;font-size:20px;font-weight:700;color:#ffffff;">PDC Operations Manual</h1>
          </td>
        </tr>
        <tr>
          <td style="padding:32px;">
            <p style="margin:0 0 8px;font-size:15px;color:#1E293B;">Hi ${escHtml(assigneeName)},</p>
            <p style="margin:0 0 24px;font-size:15px;color:#475569;line-height:1.6;">${message}</p>
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;margin-bottom:24px;">
              <tr>
                <td style="padding:20px 24px;">
                  <p style="margin:0 0 4px;">
                    <span style="display:inline-block;padding:2px 10px;border-radius:9999px;font-size:11px;font-weight:700;background:${phaseColor}22;color:${phaseColor};border:1px solid ${phaseColor}44;">${escHtml(pc.label)} &middot; Week ${escHtml(String(task.weekNumber))}, ${escHtml(String(task.year ?? DEFAULT_YEAR))}</span>
                  </p>
                  <h2 style="margin:10px 0 0;font-size:17px;font-weight:700;color:#0C4A6E;">${escHtml(task.title)}</h2>
                  ${task.description ? `<p style="margin:8px 0 0;font-size:14px;color:#64748B;line-height:1.6;">${escHtml(task.description)}</p>` : ""}
                  <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;border-top:1px solid #E2E8F0;padding-top:16px;">
                    <tr>
                      <td style="font-size:12px;color:#94A3B8;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;padding-bottom:4px;">Due Date</td>
                    </tr>
                    <tr>
                      <td style="font-size:14px;color:#1E293B;font-weight:600;">${escHtml(dueDateStr)}</td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
            <div style="text-align: center; margin: 24px 0;">
              <a href="https://pdc.nexteducationgroup.com"
                 style="background: #0C4A6E; color: white; padding: 12px 28px;
                        border-radius: 6px; text-decoration: none;
                        font-weight: 600; font-size: 14px;
                        display: inline-block;">
                Open PDC Manual
              </a>
            </div>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 32px;background:#F8FAFC;border-top:1px solid #E2E8F0;">
            <p style="margin:0;font-size:13px;color:#475569;font-weight:600;">PDC Operations Team</p>
            <p style="margin:4px 0 0;font-size:11px;color:#94A3B8;">NEXT Education Group &middot; This is an automated notification, please do not reply.</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  return { subject, html };
}

// ── Users ─────────────────────────────────────────────────────────────────────

async function getUsers() {
  const result = await db.send(new ScanCommand({ TableName: USERS_TABLE }));
  const users = (result.Items ?? []).filter(
    item => !String(item.id).startsWith(SETTING_PREFIX)
  );
  return response(200, users);
}

async function createUser(body) {
  const { name, email, role } = JSON.parse(body ?? "{}");
  if (!name || !email || !role) {
    return response(400, { error: "name, email, and role are required" });
  }
  if (role !== "Admin" && role !== "User") {
    return response(400, { error: 'role must be "Admin" or "User"' });
  }

  const item = {
    id: randomUUID(),
    name,
    email,
    role,
    active: true,
    createdAt: new Date().toISOString(),
  };

  await db.send(new PutCommand({ TableName: USERS_TABLE, Item: item }));
  return response(201, item);
}

async function updateUser(id, body) {
  if (String(id).startsWith(SETTING_PREFIX)) return response(404, { error: "User not found" });
  const fields = JSON.parse(body ?? "{}");
  const allowed = ["name", "email", "role", "active"];
  const updates = Object.fromEntries(
    Object.entries(fields).filter(([k]) => allowed.includes(k))
  );

  if (Object.keys(updates).length === 0) {
    return response(400, { error: "No updatable fields provided" });
  }
  if (updates.role !== undefined && updates.role !== "Admin" && updates.role !== "User") {
    return response(400, { error: 'role must be "Admin" or "User"' });
  }

  const expressions = Object.keys(updates).map((k, i) => `#f${i} = :v${i}`);
  const expressionNames = Object.fromEntries(
    Object.keys(updates).map((k, i) => [`#f${i}`, k])
  );
  const expressionValues = Object.fromEntries(
    Object.values(updates).map((v, i) => [`:v${i}`, v])
  );

  const result = await db.send(
    new UpdateCommand({
      TableName: USERS_TABLE,
      Key: { id },
      UpdateExpression: `SET ${expressions.join(", ")}`,
      ExpressionAttributeNames: expressionNames,
      ExpressionAttributeValues: expressionValues,
      ReturnValues: "ALL_NEW",
    })
  );

  return response(200, result.Attributes);
}

async function deleteUser(id) {
  if (String(id).startsWith(SETTING_PREFIX)) return response(404, { error: "User not found" });
  await db.send(new DeleteCommand({ TableName: USERS_TABLE, Key: { id } }));
  return response(200, { message: "User deleted" });
}

// ── Settings (stored in the users table as "setting#{key}" items) ─────────────

async function getSetting(key) {
  const result = await db.send(
    new GetCommand({ TableName: USERS_TABLE, Key: { id: SETTING_PREFIX + key } })
  );
  if (!result.Item) return response(200, { key, year: null });
  const { id: _id, updatedAt: _updatedAt, ...value } = result.Item;
  return response(200, { key, ...value });
}

async function updateSetting(key, body) {
  if (key !== "default-year") {
    return response(400, { error: 'Unknown setting key. Only "default-year" is supported' });
  }
  const { year } = JSON.parse(body ?? "{}");
  const yearNum = year === undefined || year === null ? NaN : Number(year);
  if (!isValidYear(yearNum)) {
    return response(400, { error: "year must be an integer between 2000 and 2100" });
  }
  await db.send(
    new PutCommand({
      TableName: USERS_TABLE,
      Item: { id: SETTING_PREFIX + key, year: yearNum, updatedAt: new Date().toISOString() },
    })
  );
  return response(200, { key, year: yearNum });
}

// ── Tasks ─────────────────────────────────────────────────────────────────────

async function getTasksByWeek(weekNumber, yearParam) {
  if (!weekNumber) {
    return response(400, { error: "weekNumber query parameter is required" });
  }

  const year = yearParam === undefined || yearParam === null ? DEFAULT_YEAR : Number(yearParam);
  if (!isValidYear(year)) {
    return response(400, { error: "year must be an integer between 2000 and 2100" });
  }

  const result = await db.send(
    new QueryCommand({
      TableName: TASKS_TABLE,
      IndexName: "weekNumber-phase-index",
      KeyConditionExpression: "weekNumber = :w",
      FilterExpression: year === DEFAULT_YEAR
        ? "attribute_not_exists(#yr) OR #yr = :y"
        : "#yr = :y",
      ExpressionAttributeNames: { "#yr": "year" },
      ExpressionAttributeValues: { ":w": Number(weekNumber), ":y": year },
    })
  );

  return response(200, result.Items ?? []);
}

async function getTask(id) {
  const result = await db.send(
    new GetCommand({ TableName: TASKS_TABLE, Key: { id } })
  );
  if (!result.Item) return response(404, { error: "Task not found" });
  return response(200, result.Item);
}

async function createTask(body) {
  const { weekNumber, phase, title, description, dueDate, assignees, createdBy, silent, cc, year } =
    JSON.parse(body ?? "{}");

  if (!weekNumber || !phase || !title || !createdBy) {
    return response(400, { error: "weekNumber, phase, title, and createdBy are required" });
  }

  const taskYear = year === undefined || year === null ? DEFAULT_YEAR : Number(year);
  if (!isValidYear(taskYear)) {
    return response(400, { error: "year must be an integer between 2000 and 2100" });
  }

  const item = {
    id: randomUUID(),
    weekNumber: Number(weekNumber),
    year: taskYear,
    phase,
    title,
    description: description ?? "",
    dueDate: dueDate ?? null,
    assignees: assignees ?? [],
    createdBy,
    status: "Not Started",
    createdAt: new Date().toISOString(),
    cc: cc ?? [],
  };

  await db.send(new PutCommand({ TableName: TASKS_TABLE, Item: item }));

  // Send assignment emails - failures are logged but never block the response
  if (!silent) {
    for (const assignee of (item.assignees ?? [])) {
      try {
        await sendEmail(
          [{ name: assignee.name, email: assignee.email }],
          `New Task Assigned: ${item.title}`,
          buildAssignmentEmailHtml(item, assignee.name),
          item.cc
        );
      } catch (err) {
        console.error(`Assignment email failed for ${assignee.email}:`, err);
      }
    }
  }

  return response(200, item);
}

async function updateTask(id, body) {
  const fields = JSON.parse(body ?? "{}");
  const allowed = ["title", "description", "dueDate", "assignees", "phase", "status", "cc"];
  const updates = Object.fromEntries(
    Object.entries(fields).filter(([k]) => allowed.includes(k))
  );

  if (Object.keys(updates).length === 0) {
    return response(400, { error: "No updatable fields provided" });
  }

  // Fetch existing task before updating so we can detect newly added assignees
  const existing = await db.send(new GetCommand({ TableName: TASKS_TABLE, Key: { id } }));
  const existingTask = existing.Item;

  let newAssignees = [];
  if (existingTask && "assignees" in fields) {
    const existingIds = new Set((existingTask.assignees || []).map(a => a.id));
    newAssignees = (fields.assignees || []).filter(a => !existingIds.has(a.id));
  }

  const expressions = Object.keys(updates).map((k, i) => `#f${i} = :v${i}`);
  const expressionNames = Object.fromEntries(
    Object.keys(updates).map((k, i) => [`#f${i}`, k])
  );
  const expressionValues = Object.fromEntries(
    Object.values(updates).map((v, i) => [`:v${i}`, v])
  );

  const result = await db.send(
    new UpdateCommand({
      TableName: TASKS_TABLE,
      Key: { id },
      UpdateExpression: `SET ${expressions.join(", ")}`,
      ExpressionAttributeNames: expressionNames,
      ExpressionAttributeValues: expressionValues,
      ReturnValues: "ALL_NEW",
    })
  );

  // Send assignment emails to newly added assignees - failures never block the response
  if (newAssignees.length > 0) {
    const updatedTask = { ...existingTask, ...updates };
    for (const assignee of newAssignees) {
      try {
        await sendEmail(
          [{ name: assignee.name, email: assignee.email }],
          `New Task Assigned: ${updatedTask.title}`,
          buildAssignmentEmailHtml(updatedTask, assignee.name),
          existingTask?.cc
        );
      } catch (err) {
        console.error(`Assignment email failed for ${assignee.email}:`, err);
      }
    }
  }

  return response(200, result.Attributes);
}

async function deleteTask(id) {
  await db.send(new DeleteCommand({ TableName: TASKS_TABLE, Key: { id } }));
  return response(200, { message: "Task deleted" });
}

// ── Deadline reminders ────────────────────────────────────────────────────────

async function handleDeadlineReminders() {
  const result = await db.send(new ScanCommand({ TableName: TASKS_TABLE }));
  const tasks = result.Items ?? [];

  const today = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
    .toISOString().slice(0, 10);
  const twoDaysLater = new Date(Date.now() + (5.5 * 60 + 2 * 24 * 60) * 60 * 1000)
    .toISOString().slice(0, 10);

  for (const task of tasks) {
    if (!task.assignees || task.assignees.length === 0) continue;

    let type = null;
    if (task.dueDate === twoDaysLater && task.status !== "Completed") {
      type = "2day";
    } else if (task.dueDate === today && task.status !== "Completed") {
      type = "deadline";
    }
    if (!type) continue;

    for (const assignee of task.assignees) {
      try {
        const { subject, html } = buildReminderEmailHtml(task, assignee.name, type);
        await sendEmail([{ name: assignee.name, email: assignee.email }], subject, html);
      } catch (err) {
        console.error(`Reminder email failed for ${assignee.email} (task ${task.id}):`, err);
      }
    }
  }
}

// ── Router ────────────────────────────────────────────────────────────────────

export const handler = async (event) => {
  if (event.source === "eventbridge" && event.action === "deadline-reminder") {
    await handleDeadlineReminders();
    return { statusCode: 200, body: "Done" };
  }

  const method = event.httpMethod;
  const path = event.path ?? "";

  if (method === "OPTIONS") {
    return { statusCode: 200, headers: CORS_HEADERS, body: "" };
  }

  try {
    // ── Users ──────────────────────────────────────────────────────────────
    if (method === "GET" && path === "/users") {
      return await getUsers();
    }
    if (method === "POST" && path === "/users") {
      return await createUser(event.body);
    }
    const userIdMatch = path.match(/^\/users\/([^/]+)$/);
    if (userIdMatch) {
      if (method === "PUT")    return await updateUser(userIdMatch[1], event.body);
      if (method === "DELETE") return await deleteUser(userIdMatch[1]);
    }

    // ── Tasks ──────────────────────────────────────────────────────────────
    if (method === "GET" && path === "/tasks") {
      return await getTasksByWeek(event.queryStringParameters?.weekNumber, event.queryStringParameters?.year);
    }
    if (method === "POST" && path === "/tasks") {
      return await createTask(event.body);
    }
    const taskIdMatch = path.match(/^\/tasks\/([^/]+)$/);
    if (taskIdMatch) {
      if (method === "GET")    return await getTask(taskIdMatch[1]);
      if (method === "PUT")    return await updateTask(taskIdMatch[1], event.body);
      if (method === "DELETE") return await deleteTask(taskIdMatch[1]);
    }

    // ── Settings ───────────────────────────────────────────────────────────
    const settingMatch = path.match(/^\/settings\/([^/]+)$/);
    if (settingMatch) {
      if (method === "GET") return await getSetting(settingMatch[1]);
      if (method === "PUT") return await updateSetting(settingMatch[1], event.body);
    }

    return response(404, { error: "Not found" });
  } catch (err) {
    console.error(err);
    return response(500, { error: "Internal server error" });
  }
};
