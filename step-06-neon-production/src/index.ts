import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler, fromJsonSchema } from "@modelcontextprotocol/server";
import { z } from "zod";
import pg from "pg";

const { Pool } = pg;

const BUSINESS_QUESTIONS = [
  "monthly_revenue",
  "top_products",
  "best_customers",
  "revenue_by_category",
  "orders_by_month",
  "average_order_value",
  "city_sales",
  "repeat_customers",
  "product_revenue",
  "monthly_customers",
] as const;

type EnvWithAuth = {
  AUTH_DB: unknown;
  NOTES?: unknown;
  HYPERDRIVE?: { connectionString: string };
  NEON_DB_URL?: string;
  ORG_ID?: string;
};

function validateOAuthToken(authHeader: string): { valid: boolean; userId?: string; organizationId?: string; role?: string } | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null

  const token = authHeader.substring(7)
  // Simple token validation - in production use proper JWT validation
  if (!token || token.length <= 10) return null

  // Return validated user info
  return {
    valid: true,
    userId: 'validated',
    organizationId: 'personal',
    role: 'member'
  }
}

function getOrgId(extra: any, env: EnvWithAuth): string {
  return extra?.authInfo?.props?.organizationId || env.ORG_ID || "personal";
}

function jsonText(value: unknown): string {
  return typeof value === "string" ? value : JSON.stringify(value, null, 2);
}

async function getPool(env: EnvWithAuth): Promise<pg.Pool> {
  // Prefer Hyperdrive in production, fall back to NEON_DB_URL for local dev
  let connectionString: string;

  if (env.HYPERDRIVE?.connectionString) {
    connectionString = env.HYPERDRIVE.connectionString;
  } else if (env.NEON_DB_URL) {
    connectionString = env.NEON_DB_URL;
  } else {
    throw new Error("No database connection available. Set HYPERDRIVE binding or NEON_DB_URL secret.");
  }

  const pool = new Pool({
    connectionString,
    max: 5, // Limit connections for Workers
  });
  pool.on("error", (err: Error) => {
    console.error("Unhandled pg client error (logged, not crashing):", err);
  });
  return pool;
}

/**
 * forTenant - Run queries within a transaction scoped to a specific tenant.
 * This is the core of row-level security enforcement (book lesson 19.9).
 *
 * - Opens a transaction
 * - Sets app.tenant_id = orgId via SET LOCAL (lasts only for this transaction)
 * - Runs the provided function with the client
 * - Commits or rolls back
 * - Releases the client back to the pool
 *
 * This ensures that even with pooled connections, one request's tenant never
 * leaks to the next request on the same connection.
 */
async function forTenant<T>(
  orgId: string,
  pool: pg.Pool,
  fn: (client: pg.PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // SET LOCAL makes this setting last only for the current transaction
    // The 'true' as third arg makes current_setting return NULL if not set (fail closed)
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [orgId]);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

const QUESTION_SQL: Record<string, string> = {
  monthly_revenue: `
    SELECT DATE_TRUNC('month', o.order_date) AS month,
           COALESCE(SUM(oi.unit_price * oi.quantity), 0) AS revenue,
           COUNT(DISTINCT o.order_id) AS order_count
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id AND oi.org_id = o.org_id
    WHERE o.org_id = $1
    GROUP BY 1 ORDER BY 1`,
  top_products: `
    SELECT p.name AS product, p.current_price, SUM(oi.quantity) AS total_quantity,
           SUM(oi.unit_price * oi.quantity) AS total_revenue
    FROM order_items oi
    JOIN products p ON p.product_id = oi.product_id AND p.org_id = oi.org_id
    WHERE oi.org_id = $1
    GROUP BY p.name, p.current_price
    ORDER BY total_revenue DESC LIMIT 10`,
  best_customers: `
    SELECT c.name AS customer, c.city, COUNT(DISTINCT o.order_id) AS orders,
           SUM(oi.unit_price * oi.quantity) AS total_spend
    FROM orders o
    JOIN customers c ON c.customer_id = o.customer_id AND c.org_id = o.org_id
    JOIN order_items oi ON oi.order_id = o.order_id AND oi.org_id = o.org_id
    WHERE o.org_id = $1
    GROUP BY c.name, c.city
    ORDER BY total_spend DESC LIMIT 10`,
  revenue_by_category: `
    SELECT cat.name AS category, SUM(oi.unit_price * oi.quantity) AS revenue,
           SUM(oi.quantity) AS units
    FROM order_items oi
    JOIN products p ON p.product_id = oi.product_id AND p.org_id = oi.org_id
    LEFT JOIN categories cat ON cat.category_id = p.category_id AND cat.org_id = p.org_id
    WHERE oi.org_id = $1 GROUP BY cat.name ORDER BY revenue DESC`,
  orders_by_month: `
    SELECT DATE_TRUNC('month', order_date) AS month, COUNT(*) AS orders
    FROM orders WHERE org_id = $1 GROUP BY 1 ORDER BY 1`,
  average_order_value: `
    SELECT COALESCE(AVG(order_total), 0) AS average_order_value
    FROM (SELECT o.order_id, SUM(oi.unit_price * oi.quantity) AS order_total
          FROM orders o JOIN order_items oi ON oi.order_id = o.order_id AND oi.org_id = o.org_id
          WHERE o.org_id = $1 GROUP BY o.order_id) t`,
  city_sales: `
    SELECT c.city, COUNT(DISTINCT o.order_id) AS orders,
           SUM(oi.unit_price * oi.quantity) AS revenue
    FROM orders o
    JOIN customers c ON c.customer_id = o.customer_id AND c.org_id = o.org_id
    JOIN order_items oi ON oi.order_id = o.order_id AND oi.org_id = o.org_id
    WHERE o.org_id = $1 GROUP BY c.city ORDER BY revenue DESC`,
  repeat_customers: `
    SELECT COUNT(*) AS repeat_customers,
           COALESCE(SUM(order_count), 0) AS repeat_orders
    FROM (SELECT customer_id, COUNT(*) AS order_count
          FROM orders WHERE org_id = $1 GROUP BY customer_id HAVING COUNT(*) > 1) t`,
  product_revenue: `
    SELECT p.name AS product, SUM(oi.unit_price * oi.quantity) AS revenue
    FROM order_items oi
    JOIN products p ON p.product_id = oi.product_id AND p.org_id = oi.org_id
    WHERE oi.org_id = $1 GROUP BY p.name ORDER BY revenue DESC`,
  monthly_customers: `
    SELECT DATE_TRUNC('month', order_date) AS month,
           COUNT(DISTINCT customer_id) AS customers
    FROM orders WHERE org_id = $1 GROUP BY 1 ORDER BY 1`,
};

const COMPARE_SQL: Record<string, { flat: string; normalized: string }> = {
  monthly_revenue: {
    flat: `SELECT DATE_TRUNC('month', order_date) AS month,
                  SUM(unit_price * quantity) AS revenue,
                  COUNT(DISTINCT order_id) AS order_count
           FROM staging.flat_sales WHERE org_id = $1 GROUP BY 1 ORDER BY 1`,
    normalized: QUESTION_SQL.monthly_revenue,
  },
  top_products: {
    flat: `SELECT product_name AS product, SUM(quantity) AS total_quantity,
                  SUM(unit_price * quantity) AS total_revenue
           FROM staging.flat_sales WHERE org_id = $1
           GROUP BY product_name ORDER BY total_revenue DESC LIMIT 10`,
    normalized: QUESTION_SQL.top_products,
  },
  best_customers: {
    flat: `SELECT customer_name AS customer, customer_city AS city,
                  COUNT(DISTINCT order_id) AS orders,
                  SUM(unit_price * quantity) AS total_spend
           FROM staging.flat_sales WHERE org_id = $1
           GROUP BY customer_name, customer_city
           ORDER BY total_spend DESC LIMIT 10`,
    normalized: QUESTION_SQL.best_customers,
  },
};

function createServer(mcpArgs: any, env: any) {
  const server = new McpServer({
    name: "learn-mcp-step-06",
    version: "2026-07-28",
  });

  server.registerTool(
    "describe_schema",
    {
      title: "Describe schema",
      description: "Describe the normalized sales tables, columns, primary keys and foreign keys visible to the signed-in company. Use this first to understand the schema, then answer_business_question for sales questions.",
      inputSchema: fromJsonSchema({
        type: 'object',
        properties: {},
      }),
      annotations: { readOnlyHint: true },
    },
    async (_args: any, extra: any) => {
      const orgId = getOrgId(extra, env as EnvWithAuth);
      const pool = await getPool(env as EnvWithAuth);
      try {
        return await forTenant(orgId, pool, async (client) => {
          const cols = await client.query(
            `SELECT table_name, column_name, data_type
             FROM information_schema.columns
             WHERE table_schema = 'public'
               AND table_name IN ('customers','categories','products','orders','order_items')
             ORDER BY table_name, ordinal_position`
          );
          const fks = await client.query(
            `SELECT tc.table_name AS from_table, kcu.column_name AS from_column,
                    ccu.table_name AS to_table, ccu.column_name AS to_column
             FROM information_schema.table_constraints tc
             JOIN information_schema.key_column_usage kcu
               ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
             JOIN information_schema.constraint_column_usage ccu
               ON ccu.constraint_name = tc.constraint_name AND ccu.table_schema = tc.table_schema
             WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_schema = 'public'
             ORDER BY tc.table_name, kcu.ordinal_position`
          );
          const byTable = new Map<string, { name: string; columns: { name: string; type: string }[] }>();
          for (const r of cols.rows) {
            if (!byTable.has(r.table_name)) byTable.set(r.table_name, { name: r.table_name, columns: [] });
            byTable.get(r.table_name)!.columns.push({ name: r.column_name, type: r.data_type });
          }
          const tables = Array.from(byTable.values());
          const foreignKeys = fks.rows.map((r: any) => ({
            fromTable: r.from_table, fromColumn: r.from_column, toTable: r.to_table, toColumn: r.to_column,
          }));
          const lines = tables.map((t) => `${t.name}(${t.columns.map((c) => `${c.name}:${c.type}`).join(", ")})`).join("\n");
          const fkLines = foreignKeys.map((f: any) => `${f.fromTable}.${f.fromColumn} -> ${f.toTable}.${f.toColumn}`).join("\n");
          return {
            content: [{ type: "text" as const, text: `Schema for org ${orgId}:\n\nTables:\n${lines}\n\nForeign keys:\n${fkLines}` }],
            structuredContent: { tables, foreignKeys },
          };
        });
      } finally {
        await pool.end();
      }
    }
  );

  server.registerTool(
    "answer_business_question",
    {
      title: "Answer business question",
      description: "Answer one fixed, parameterized sales question for the signed-in company. Questions: monthly_revenue, top_products, best_customers, revenue_by_category, orders_by_month, average_order_value, city_sales, repeat_customers, product_revenue, monthly_customers.",
      inputSchema: fromJsonSchema({
        type: 'object',
        properties: {
          question: { type: 'string', enum: BUSINESS_QUESTIONS },
        },
        required: ['question']
      }),
      annotations: { readOnlyHint: true },
    },
    async (args: any, extra: any) => {
      const orgId = getOrgId(extra, env as EnvWithAuth);
      const question = String(args.question);
      const sql = QUESTION_SQL[question];
      if (!sql) {
        return { content: [{ type: "text" as const, text: `Unknown business question: ${question}` }], isError: true };
      }
      const pool = await getPool(env as EnvWithAuth);
      try {
        return await forTenant(orgId, pool, async (client) => {
          const result = await client.query(sql, [orgId]);
          return {
            content: [{ type: "text" as const, text: `Result for "${question}" (org ${orgId}):\n${jsonText(result.rows)}` }],
            structuredContent: { question, orgId, rows: result.rows, rowCount: result.rowCount ?? result.rows.length },
          };
        });
      } finally {
        await pool.end();
      }
    }
  );

  server.registerTool(
    "compare_designs",
    {
      title: "Compare designs",
      description: "Compare a fixed question on staging.flat_sales versus the normalized tables, and report flat-spreadsheet anomalies (especially customers with more than one city). Supported questions: monthly_revenue, top_products, best_customers.",
      inputSchema: fromJsonSchema({
        type: 'object',
        properties: {
          question: { type: 'string', enum: ["monthly_revenue", "top_products", "best_customers"] },
        },
        required: ['question']
      }),
      annotations: { readOnlyHint: true },
    },
    async (args: any, extra: any) => {
      const orgId = getOrgId(extra, env as EnvWithAuth);
      const question = String(args.question);
      const pair = COMPARE_SQL[question];
      const pool = await getPool(env as EnvWithAuth);
      try {
        return await forTenant(orgId, pool, async (client) => {
          const flat = await client.query(pair.flat, [orgId]);
          const normalized = await client.query(pair.normalized, [orgId]);
          const anomalyRows = await client.query(
            `SELECT customer_name, COUNT(DISTINCT customer_city) AS cities,
                    STRING_AGG(DISTINCT customer_city, ', ') AS city_list
             FROM staging.flat_sales WHERE org_id = $1
             GROUP BY customer_name HAVING COUNT(DISTINCT customer_city) > 1`,
            [orgId]
          );
          const anomalies = anomalyRows.rows.map(
            (r: any) => `Flat table anomaly: "${r.customer_name}" has ${r.cities} cities (${r.city_list}); normalized customers keeps one city per customer.`
          );
          const text = `Design comparison for "${question}" (org ${orgId})\n\nFlat (staging.flat_sales):\n${jsonText(flat.rows)}\n\nNormalized:\n${jsonText(normalized.rows)}\n\nAnomalies:\n${anomalies.length ? anomalies.join("\n") : "None found for this org."}`;
          return {
            content: [{ type: "text" as const, text }],
            structuredContent: { question, orgId, flatResult: flat.rows, normalizedResult: normalized.rows, anomalies },
          };
        });
      } finally {
        await pool.end();
      }
    }
  );

  // --- NEW TOOLS FOR STEP 06 ---

  server.registerTool(
    "list_orders",
    {
      title: "List orders",
      description: "List orders for the signed-in company with cursor pagination and optional filters. Returns a page of orders with a next_cursor for pagination.",
      inputSchema: fromJsonSchema({
        type: 'object',
        properties: {
          cursor: { type: 'string', description: "Opaque cursor from previous page (format: 'order_date,order_id')" },
          limit: { type: 'integer', minimum: 1, maximum: 100, default: 20, description: "Maximum orders per page" },
          date_from: { type: 'string', format: 'date', description: "Filter orders from this date (inclusive)" },
          date_to: { type: 'string', format: 'date', description: "Filter orders to this date (inclusive)" },
          customer_id: { type: 'string', description: "Filter by customer ID" },
          product_id: { type: 'string', description: "Filter by product ID (via order_items)" },
          status: { type: 'string', enum: ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'], description: "Filter by order status" },
        },
      }),
      annotations: { readOnlyHint: true },
    },
    async (args: any, extra: any) => {
      const orgId = getOrgId(extra, env as EnvWithAuth);
      const limit = Math.min(args.limit ?? 20, 100);
      const pool = await getPool(env as EnvWithAuth);
      try {
        return await forTenant(orgId, pool, async (client) => {
          // Build WHERE clause with filters
          const conditions = ["o.org_id = $1"];
          const params: any[] = [orgId];
          let paramIdx = 2;

          if (args.date_from) {
            conditions.push(`o.order_date >= $${paramIdx++}`);
            params.push(args.date_from);
          }
          if (args.date_to) {
            conditions.push(`o.order_date <= $${paramIdx++}`);
            params.push(args.date_to);
          }
          if (args.customer_id) {
            conditions.push(`o.customer_id = $${paramIdx++}`);
            params.push(args.customer_id);
          }
          if (args.status) {
            conditions.push(`o.status = $${paramIdx++}`);
            params.push(args.status);
          }
          if (args.product_id) {
            conditions.push(`EXISTS (SELECT 1 FROM order_items oi WHERE oi.order_id = o.order_id AND oi.product_id = $${paramIdx} AND oi.org_id = o.org_id)`);
            params.push(args.product_id);
            paramIdx++;
          }

          // Cursor-based pagination: decode cursor into (order_date, order_id)
          if (args.cursor) {
            const [cursorDate, cursorId] = args.cursor.split(',');
            if (cursorDate && cursorId) {
              conditions.push(`(o.order_date, o.order_id) > ($${paramIdx}::timestamp, $${paramIdx + 1}::text)`);
              params.push(cursorDate, cursorId);
              paramIdx += 2;
            }
          }

          const whereClause = conditions.join(" AND ");

          // Get total count (for context budgeting)
          const countResult = await client.query(
            `SELECT COUNT(*) FROM orders o WHERE ${whereClause}`,
            params
          );
          const totalCount = parseInt(countResult.rows[0].count, 10);

          // Fetch page + 1 to detect if there's a next page
          params.push(limit + 1);
          const pageResult = await client.query(
            `SELECT o.order_id, o.customer_id, o.order_date, o.status,
                    COALESCE(SUM(oi.unit_price * oi.quantity), 0) AS order_total,
                    COUNT(oi.item_id) AS item_count
             FROM orders o
             LEFT JOIN order_items oi ON oi.order_id = o.order_id AND oi.org_id = o.org_id
             WHERE ${whereClause}
             GROUP BY o.order_id, o.customer_id, o.order_date, o.status
             ORDER BY o.order_date DESC, o.order_id DESC
             LIMIT $${paramIdx}`,
            params
          );

          const rows = pageResult.rows;
          const hasNextPage = rows.length > limit;
          const pageRows = hasNextPage ? rows.slice(0, limit) : rows;

          let nextCursor: string | undefined;
          if (hasNextPage && pageRows.length > 0) {
            const last = pageRows[pageRows.length - 1];
            nextCursor = `${last.order_date.toISOString()},${last.order_id}`;
          }

          return {
            content: [{ type: "text" as const, text: `Orders for org ${orgId} (page of ${pageRows.length}, total ${totalCount}):\n${jsonText(pageRows)}${nextCursor ? `\n\nNext cursor: ${nextCursor}` : ''}` }],
            structuredContent: { orgId, orders: pageRows, nextCursor, totalCount, hasNextPage },
          };
        });
      } finally {
        await pool.end();
      }
    }
  );

  server.registerTool(
    "get_sales_summary",
    {
      title: "Get sales summary",
      description: "Get aggregated sales summary for the signed-in company, grouped by month, product, or customer. Returns pre-aggregated totals that fit in the model's context.",
      inputSchema: fromJsonSchema({
        type: 'object',
        properties: {
          group_by: { type: 'string', enum: ['month', 'product', 'customer'], description: "Group totals by month, product, or customer" },
          date_from: { type: 'string', format: 'date', description: "Optional start date filter" },
          date_to: { type: 'string', format: 'date', description: "Optional end date filter" },
        },
        required: ['group_by']
      }),
      annotations: { readOnlyHint: true },
    },
    async (args: any, extra: any) => {
      const orgId = getOrgId(extra, env as EnvWithAuth);
      const pool = await getPool(env as EnvWithAuth);
      try {
        return await forTenant(orgId, pool, async (client) => {
          const conditions = ["o.org_id = $1"];
          const params: any[] = [orgId];
          let paramIdx = 2;

          if (args.date_from) {
            conditions.push(`o.order_date >= $${paramIdx++}`);
            params.push(args.date_from);
          }
          if (args.date_to) {
            conditions.push(`o.order_date <= $${paramIdx++}`);
            params.push(args.date_to);
          }
          const whereClause = conditions.join(" AND ");

          let sql: string;
          if (args.group_by === "month") {
            sql = `
              SELECT DATE_TRUNC('month', o.order_date) AS month,
                     COUNT(DISTINCT o.order_id) AS orders,
                     COALESCE(SUM(oi.unit_price * oi.quantity), 0) AS revenue,
                     COALESCE(AVG(oi.unit_price * oi.quantity), 0) AS avg_order_value
              FROM orders o
              LEFT JOIN order_items oi ON oi.order_id = o.order_id AND oi.org_id = o.org_id
              WHERE ${whereClause}
              GROUP BY 1 ORDER BY 1`;
          } else if (args.group_by === "product") {
            sql = `
              SELECT p.name AS product, p.current_price,
                     SUM(oi.quantity) AS units_sold,
                     SUM(oi.unit_price * oi.quantity) AS revenue,
                     COUNT(DISTINCT o.order_id) AS order_count
              FROM order_items oi
              JOIN products p ON p.product_id = oi.product_id AND p.org_id = oi.org_id
              JOIN orders o ON o.order_id = oi.order_id AND o.org_id = oi.org_id
              WHERE ${whereClause.replace("o.org_id", "o.org_id")}
              GROUP BY p.name, p.current_price
              ORDER BY revenue DESC`;
          } else { // customer
            sql = `
              SELECT c.name AS customer, c.city,
                     COUNT(DISTINCT o.order_id) AS orders,
                     SUM(oi.unit_price * oi.quantity) AS total_spend,
                     COALESCE(AVG(oi.unit_price * oi.quantity), 0) AS avg_order_value
              FROM orders o
              JOIN customers c ON c.customer_id = o.customer_id AND c.org_id = o.org_id
              JOIN order_items oi ON oi.order_id = o.order_id AND oi.org_id = o.org_id
              WHERE ${whereClause}
              GROUP BY c.name, c.city
              ORDER BY total_spend DESC`;
          }

          const result = await client.query(sql, params);
          return {
            content: [{ type: "text" as const, text: `Sales summary by ${args.group_by} for org ${orgId}:\n${jsonText(result.rows)}` }],
            structuredContent: { orgId, groupBy: args.group_by, rows: result.rows },
          };
        });
      } finally {
        await pool.end();
      }
    }
  );

  server.registerTool(
    "create_order",
    {
      title: "Create order",
      description: "Create a new order with items for the signed-in company. Validates customer and products belong to the company, copies current prices, and runs in a single transaction.",
      inputSchema: fromJsonSchema({
        type: 'object',
        properties: {
          customer_id: { type: 'string', description: "Customer ID (must belong to signed-in company)" },
          items: {
            type: 'array',
            minItems: 1,
            items: {
              type: 'object',
              properties: {
                product_id: { type: 'string', description: "Product ID (must belong to signed-in company)" },
                quantity: { type: 'integer', minimum: 1, description: "Quantity to order" },
              },
              required: ['product_id', 'quantity'],
            },
          },
          notes: { type: 'string', description: "Optional order notes" },
        },
        required: ['customer_id', 'items']
      }),
      annotations: { readOnlyHint: false, destructiveHint: true },
    },
    async (args: any, extra: any) => {
      const orgId = getOrgId(extra, env as EnvWithAuth);
      const pool = await getPool(env as EnvWithAuth);
      try {
        return await forTenant(orgId, pool, async (client) => {
          // Validate customer exists and belongs to org
          const customerCheck = await client.query(
            `SELECT customer_id FROM customers WHERE customer_id = $1 AND org_id = $2`,
            [args.customer_id, orgId]
          );
          if (customerCheck.rows.length === 0) {
            return {
              content: [{ type: "text" as const, text: "Customer not found or access denied" }],
              isError: true,
              structuredContent: { error: "Customer not found" },
            };
          }

          // Validate all products exist, belong to org, and get current prices
          const productIds = args.items.map((item: any) => item.product_id);
          const placeholders = productIds.map((_, i) => `$${i + 2}`).join(',');
          const productsResult = await client.query(
            `SELECT product_id, current_price FROM products WHERE product_id IN (${placeholders}) AND org_id = $1`,
            [orgId, ...productIds]
          );
          if (productsResult.rows.length !== productIds.length) {
            return {
              content: [{ type: "text" as const, text: "One or more products not found or access denied" }],
              isError: true,
              structuredContent: { error: "Invalid product(s)" },
            };
          }
          const productPrices = new Map(productsResult.rows.map(r => [r.product_id, parseFloat(r.current_price)]));

          // Build order items with copied prices
          const orderItems = args.items.map((item: any) => ({
            product_id: item.product_id,
            quantity: item.quantity,
            unit_price: productPrices.get(item.product_id)!,
          }));

          // Insert order header
          const orderResult = await client.query(
            `INSERT INTO orders (org_id, customer_id, order_date, status, notes)
             VALUES ($1, $2, now(), 'pending', $3)
             RETURNING order_id, order_date, status`,
            [orgId, args.customer_id, args.notes ?? null]
          );
          const order = orderResult.rows[0];

          // Insert order items
          for (const item of orderItems) {
            await client.query(
              `INSERT INTO order_items (org_id, order_id, product_id, quantity, unit_price)
               VALUES ($1, $2, $3, $4, $5)`,
              [orgId, order.order_id, item.product_id, item.quantity, item.unit_price]
            );
          }

          // Return created order with items
          const itemsResult = await client.query(
            `SELECT oi.item_id, oi.product_id, oi.quantity, oi.unit_price,
                    p.name AS product_name
             FROM order_items oi
             JOIN products p ON p.product_id = oi.product_id AND p.org_id = oi.org_id
             WHERE oi.order_id = $1 AND oi.org_id = $2`,
            [order.order_id, orgId]
          );

          return {
            content: [{ type: "text" as const, text: `Order created for org ${orgId}:\n${jsonText({ ...order, items: itemsResult.rows })}` }],
            structuredContent: { orgId, order: { ...order, items: itemsResult.rows } },
          };
        });
      } finally {
        await pool.end();
      }
    }
  );

  server.registerPrompt(
    "explain_schema",
    {
      title: "Explain the sales schema",
      description: "Ask the model to explain tables, keys, normal forms and the unit_price copy-on-purpose rule.",
      argsSchema: fromJsonSchema({
        type: 'object',
        properties: {},
      }),
    },
    async () => ({
      messages: [{
        role: "user" as const,
        content: { type: "text" as const, text: "Use describe_schema, then explain: (1) each table and primary key, (2) each foreign key, (3) how 1NF/2NF/3NF were applied, and (4) why order_items.unit_price is kept as a deliberate copy of the sale price instead of reading products.current_price." },
      }],
    })
  );

  return server;
}

const ISSUER = "https://learn-mcp-step-06.sas4211.workers.dev";

export default {
  async fetch(request: Request, env: any, _ctx: any) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    console.log("=== REQUEST RECEIVED ===", { pathname, url: request.url });

    if (pathname === "/test") {
      return new Response("OK - routing works!", { headers: { "Content-Type": "text/plain" } });
    }

    if (pathname === "/__debug") {
      return new Response(JSON.stringify({
        ok: true,
        pathname,
        method: request.method,
        url: request.url,
        env: {
          HYPERDRIVE: env.HYPERDRIVE ? "SET" : "NOT_SET",
          NEON_DB_URL: env.NEON_DB_URL ? "SET" : "NOT_SET",
          NOTES: env.NOTES ? "SET" : "NOT_SET",
          AUTH_DB: env.AUTH_DB ? "SET" : "NOT_SET"
        }
      }, null, 2), { headers: { "Content-Type": "application/json" } });
    }

    if (pathname === "/.well-known/oauth-authorization-server") {
      return new Response(JSON.stringify({
        issuer: ISSUER,
        authorization_endpoint: "/authorize",
        token_endpoint: "/oauth/token",
        registration_endpoint: "/oauth/register",
        scopes_supported: ["mcp:read", "mcp:write", "offline_access"],
        response_types_supported: ["code"],
        grant_types_supported: ["authorization_code", "refresh_token"],
        code_challenge_methods_supported: ["S256"],
        client_id_metadata_document_supported: true,
        token_endpoint_auth_methods_supported: ["client_secret_basic", "client_secret_post", "none"],
      }), { headers: { "Content-Type": "application/json" } });
    }

    if (pathname === "/.well-known/oauth-protected-resource") {
      return new Response(JSON.stringify({
        resource: `${ISSUER}/mcp`,
        authorization_servers: [ISSUER],
        scopes_supported: ["mcp:read", "mcp:write"],
        bearer_methods_supported: ["header"],
      }), { headers: { "Content-Type": "application/json" } });
    }

    const mcpHandler = createMcpHandler((mcpArgs) => createServer(mcpArgs, env));
    return mcpHandler.fetch(request, env);
  },
};