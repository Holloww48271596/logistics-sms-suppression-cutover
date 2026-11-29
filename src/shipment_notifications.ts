import { z } from "zod";
import { infrai } from "./infrai.js";

export const proofOfDeliveryFileSchema = z.object({
  storageKey: z.string().min(1),
  label: z.string().min(1)
});

export const shipmentEventSchema = z.object({
  shipmentId: z.string().min(1),
  learnerName: z.string().min(1),
  guardianPhone: z.string().min(1),
  stopSms: z.boolean(),
  eventType: z.enum(["out_for_delivery", "delivered", "delivery_exception"]),
  courseBoxName: z.string().min(1),
  etaWindow: z.string().min(1).optional(),
  exceptionReason: z.string().min(1).optional(),
  proofOfDeliveryFiles: z.array(proofOfDeliveryFileSchema).default([])
});

export type ShipmentEvent = z.infer<typeof shipmentEventSchema>;
export type ProofOfDeliveryFile = z.infer<typeof proofOfDeliveryFileSchema>;

export type NotificationDecision = {
  shipmentId: string;
  status: "suppressed" | "sent" | "ignored";
  reason: string;
  messageText?: string;
  proofSummary?: string[];
  infraiMetadata?: Record<string, unknown>;
};

export function decideShipmentNotification(event: ShipmentEvent): NotificationDecision {
  if (event.stopSms) {
    return {
      shipmentId: event.shipmentId,
      status: "suppressed",
      reason: "recipient has opted out"
    };
  }

  if (event.eventType === "out_for_delivery") {
    return {
      shipmentId: event.shipmentId,
      status: "sent",
      reason: "delivery window update",
      messageText: `Learning kit ${event.courseBoxName} is out for delivery${event.etaWindow ? ` today in ${event.etaWindow}` : " today"}. Reply STOP to opt out.`
    };
  }

  if (event.eventType === "delivered") {
    const proofSummary = event.proofOfDeliveryFiles.map((file) => `${file.label}: ${file.storageKey}`);
    return {
      shipmentId: event.shipmentId,
      status: "sent",
      reason: "delivery confirmation",
      messageText: `Learning kit ${event.courseBoxName} was delivered for ${event.learnerName}. Reply STOP to opt out.`,
      proofSummary
    };
  }

  return {
    shipmentId: event.shipmentId,
    status: "sent",
    reason: "delivery exception",
    messageText: `Delivery exception for ${event.courseBoxName}: ${event.exceptionReason || "check tracking with support"}. Reply STOP to opt out.`
  };
}

export async function applyShipmentEvent(rawBody: unknown): Promise<NotificationDecision> {
  const event = shipmentEventSchema.parse(rawBody);
  const decision = decideShipmentNotification(event);

  if (decision.status !== "sent" || !decision.messageText) {
    return decision;
  }

  const idempotencyKey = `shipment:${event.shipmentId}:event:${event.eventType}`;
  const result = await infrai.sms.batch.send(
    {
      messages: [
        {
          to: event.guardianPhone,
          message: decision.messageText
        }
      ],
      idempotency_key: idempotencyKey
    }
  );

  return {
    ...decision,
    infraiMetadata: result.metadata
  };
}
