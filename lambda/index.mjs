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

const USERS_TABLE = process.env.USERS_TABLE;
const TASKS_TABLE = process.env.TASKS_TABLE;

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

// ── Users ─────────────────────────────────────────────────────────────────────

async function getUsers() {
  const result = await db.send(new ScanCommand({ TableName: USERS_TABLE }));
  return response(200, result.Items ?? []);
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
  await db.send(new DeleteCommand({ TableName: USERS_TABLE, Key: { id } }));
  return response(200, { message: "User deleted" });
}

// ── Tasks ─────────────────────────────────────────────────────────────────────

async function getTasksByWeek(weekNumber) {
  if (!weekNumber) {
    return response(400, { error: "weekNumber query parameter is required" });
  }

  const result = await db.send(
    new QueryCommand({
      TableName: TASKS_TABLE,
      IndexName: "weekNumber-phase-index",
      KeyConditionExpression: "weekNumber = :w",
      ExpressionAttributeValues: { ":w": Number(weekNumber) },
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
  const { weekNumber, phase, title, description, dueDate, assignees, createdBy } =
    JSON.parse(body ?? "{}");

  if (!weekNumber || !phase || !title || !createdBy) {
    return response(400, { error: "weekNumber, phase, title, and createdBy are required" });
  }

  const item = {
    id: randomUUID(),
    weekNumber: Number(weekNumber),
    phase,
    title,
    description: description ?? "",
    dueDate: dueDate ?? null,
    assignees: assignees ?? [],
    createdBy,
    status: "Not Started",
    createdAt: new Date().toISOString(),
  };

  await db.send(new PutCommand({ TableName: TASKS_TABLE, Item: item }));
  return response(201, item);
}

async function updateTask(id, body) {
  const fields = JSON.parse(body ?? "{}");
  const allowed = ["title", "description", "dueDate", "assignees", "phase", "status"];
  const updates = Object.fromEntries(
    Object.entries(fields).filter(([k]) => allowed.includes(k))
  );

  if (Object.keys(updates).length === 0) {
    return response(400, { error: "No updatable fields provided" });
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

  return response(200, result.Attributes);
}

async function deleteTask(id) {
  await db.send(new DeleteCommand({ TableName: TASKS_TABLE, Key: { id } }));
  return response(200, { message: "Task deleted" });
}

// ── Router ────────────────────────────────────────────────────────────────────

export const handler = async (event) => {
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
      return await getTasksByWeek(event.queryStringParameters?.weekNumber);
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

    return response(404, { error: "Not found" });
  } catch (err) {
    console.error(err);
    return response(500, { error: "Internal server error" });
  }
};
