import { handleShipmentEventRequest } from "../src/shipment_event_endpoint.js";

const recipient = process.env.DEMO_RECIPIENT;
if (!recipient) {
  throw new Error("DEMO_RECIPIENT is required");
}

const sampleEvent = {
  shipmentId: "ship_2048",
  learnerName: "Mina",
  guardianPhone: recipient,
  stopSms: false,
  eventType: "delivered",
  courseBoxName: "Physics Lab Week 3",
  proofOfDeliveryFiles: [
    {
      storageKey: "pod/ship_2048/front-door.jpg",
      label: "door photo"
    },
    {
      storageKey: "pod/ship_2048/signature.png",
      label: "signature"
    }
  ]
};

const request = new Request("http://localhost/shipment-events", {
  method: "POST",
  headers: {
    "content-type": "application/json"
  },
  body: JSON.stringify(sampleEvent)
});

const response = await handleShipmentEventRequest(request);
const json = await response.json();
console.log(JSON.stringify(json, null, 2));
