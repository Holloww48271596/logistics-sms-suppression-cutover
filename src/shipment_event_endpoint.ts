import { z, ZodError } from "zod";
import { applyShipmentEvent } from "./shipment_notifications.js";
import { InfraiError } from "./infrai.js";

const contentTypeSchema = z.string().includes("application/json");

export async function handleShipmentEventRequest(request: Request): Promise<Response> {
  const contentType = request.headers.get("content-type") || "";
  const parsedType = contentTypeSchema.safeParse(contentType);

  if (!parsedType.success) {
    return Response.json({ error: "content-type must be application/json" }, { status: 415 });
  }

  const body = await request.json();

  try {
    const decision = await applyShipmentEvent(body);
    return Response.json(decision, { status: 200 });
  } catch (error) {
    if (error instanceof ZodError) {
      return Response.json(
        {
          error: "invalid shipment event",
          issues: error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message }))
        },
        { status: 400 }
      );
    }

    if (error instanceof InfraiError) {
      const status = error.status >= 400 && error.status < 500 ? error.status : 502;
      return Response.json({ error: error.message }, { status });
    }

    throw error;
  }
}
