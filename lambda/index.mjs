import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  ScanCommand,
  PutCommand,
  UpdateCommand,
  DeleteCommand,
} from "@aws-sdk/lib-dynamodb";
import { randomUUID } from "crypto";

const client = new DynamoDBClient({ region: process.env.AWS_REGION ?? "us-east-1" });
const db = DynamoDBDocumentClient.from(client);

const USERS_TABLE = process.env.USERS_TABLE;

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

export const handler = async (event) => {
  const method = event.httpMethod;
  const path = event.path ?? "";

  if (method === "OPTIONS") {
    return { statusCode: 200, headers: CORS_HEADERS, body: "" };
  }

  try {
    // GET /users
    if (method === "GET" && path === "/users") {
      return await getUsers();
    }

    // POST /users
    if (method === "POST" && path === "/users") {
      return await createUser(event.body);
    }

    // PUT /users/{id}
    const putMatch = path.match(/^\/users\/([^/]+)$/);
    if (method === "PUT" && putMatch) {
      return await updateUser(putMatch[1], event.body);
    }

    // DELETE /users/{id}
    const deleteMatch = path.match(/^\/users\/([^/]+)$/);
    if (method === "DELETE" && deleteMatch) {
      return await deleteUser(deleteMatch[1], event.body);
    }

    return response(404, { error: "Not found" });
  } catch (err) {
    console.error(err);
    return response(500, { error: "Internal server error" });
  }
};
