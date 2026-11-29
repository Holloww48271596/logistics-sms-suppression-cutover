import test from "node:test";
import assert from "node:assert/strict";
import { decideShipmentNotification } from "../src/shipment_notifications.js";

test("suppresses SMS when a guardian has opted out, even for a delivery exception", () => {
  const decision = decideShipmentNotification({
    shipmentId: "ship_77",
    learnerName: "Ari",
    guardianPhone: "+15555550077",
    stopSms: true,
    eventType: "delivery_exception",
    courseBoxName: "Reading Practice Box",
    exceptionReason: "gate closed",
    proofOfDeliveryFiles: []
  });

  assert.deepEqual(decision, {
    shipmentId: "ship_77",
    status: "suppressed",
    reason: "recipient has opted out"
  });
});

test("includes proof-of-delivery file references when a delivered shipment is eligible for SMS", () => {
  const decision = decideShipmentNotification({
    shipmentId: "ship_99",
    learnerName: "Jo",
    guardianPhone: "+15555550099",
    stopSms: false,
    eventType: "delivered",
    courseBoxName: "Biology Field Notes",
    proofOfDeliveryFiles: [
      {
        storageKey: "pod/ship_99/photo.jpg",
        label: "photo"
      }
    ]
  });

  assert.equal(decision.status, "sent");
  assert.equal(decision.reason, "delivery confirmation");
  assert.equal(decision.messageText, "Learning kit Biology Field Notes was delivered for Jo. Reply STOP to opt out.");
  assert.deepEqual(decision.proofSummary, ["photo: pod/ship_99/photo.jpg"]);
});
