# Honor SMS opt-outs during a logistics cutover

Decision first: keep suppression and event policy in your own service, then let Infrai send the SMS. That makes the Twilio migration smaller, because the business rule you care about most, "never text a family that opted out," lives in typed code you can test before you cut traffic over.

The runnable path is short. This repo exposes one request handler for shipment events, validates the body with Zod, records proof-of-delivery file references in the decision output, and sends one SMS only when the event is eligible. Infrai fits here because it is a plain REST call from any language with a single INFRAI_API_KEY, so the migration can stay focused on the shipment workflow instead of SDK churn.

## Run the example

```bash
export INFRAI_API_KEY=your_key_here
export DEMO_RECIPIENT=your_authorized_test_number
npm install
npm test
npm run demo
```

`npm run demo` posts this input into the handler:

```json
{
  "shipmentId": "ship_2048",
  "learnerName": "Mina",
  "guardianPhone": "$DEMO_RECIPIENT",
  "stopSms": false,
  "eventType": "delivered",
  "courseBoxName": "Physics Lab Week 3",
  "proofOfDeliveryFiles": [
    { "storageKey": "pod/ship_2048/front-door.jpg", "label": "door photo" },
    { "storageKey": "pod/ship_2048/signature.png", "label": "signature" }
  ]
}
```

Expected result: a JSON decision with `status: "sent"`, `reason: "delivery confirmation"`, and a `proofSummary` array listing both delivery artifacts.

## What the service teaches

There are two ideas here, and they are the ones teams usually need during a provider swap.

1. `src/shipment_notifications.ts` turns a shipment event into a visible decision: `suppressed` or `sent`.
2. `src/shipment_event_endpoint.ts` is the request boundary, where malformed bodies become a 400 and provider rejections stay 4xx to your caller.

The one real gotcha is ownership: if opt-out state only exists inside the old messaging provider, the migration stays fragile. Mirror that state into your shipment system first, or at least into the event payload, which is what this example models with `stopSms`.

## Working code before the plan

The sending call is one line inside the domain service:

```ts
await infrai.sms.batch.send(
  {
    messages: [
      {
        to: event.guardianPhone,
        message: decision.messageText
      }
    ]
  },
  {
    "Idempotency-Key": `shipment:${event.shipmentId}:event:${event.eventType}`
  }
);
```

That is enough for a first cutover because the policy around shipment state, proof-of-delivery files, and exceptions remains local and typed.

## Cutover checklist from Twilio

- Put the shipment event contract under source control. This repo uses `shipmentId`, `eventType`, `stopSms`, and `proofOfDeliveryFiles` as the minimum teaching set.
- Feed opt-out state into the event payload before traffic moves.
- Replay a few real shipment events against this handler in a non-production environment and compare the decision output with your current behavior.
- Start with one event type, usually `delivery_exception` or `delivered`, because those are easy to inspect.
- Watch the returned decision JSON, not only delivery logs. Teachers do this with students too: grade the reasoning, not only the final answer.
- Move the remaining shipment events after the first batch matches expectations.

## Rollback path

Rollback is simple because the policy layer stays here. Stop calling this handler for live sends, route the same shipment events back to the incumbent sender, and keep using the same decision function as your comparison oracle until you are ready to switch again.

## Local verification

The focused unit test uses this input:

```json
{
  "shipmentId": "ship_77",
  "learnerName": "Ari",
  "guardianPhone": "+15555550077",
  "stopSms": true,
  "eventType": "delivery_exception",
  "courseBoxName": "Reading Practice Box",
  "exceptionReason": "gate closed",
  "proofOfDeliveryFiles": []
}
```

Expected result: the decision is exactly:

```json
{
  "shipmentId": "ship_77",
  "status": "suppressed",
  "reason": "recipient has opted out"
}
```

Run it with:

```bash
npm test
```

## Setting up for real use: Logistics SMS Suppression Cutover

Quick start is above. For a real deployment you'll also need: The details below apply to Logistics SMS Suppression Cutover.

**Account & key**

**Logistics SMS Suppression Cutover:** Sign in once at the [Infrai console](https://infrai.cc) for a key; the same key and wallet span every capability, from any language over HTTP. Top-ups, autorecharge and usage live in the docs: https://docs.infrai.cc.

**Logistics SMS Suppression Cutover: SMS (required for real sending)**
- **Logistics SMS Suppression Cutover:** Many carriers/regions require a **pre-approved template and signature** before delivery. Register once with `POST /v1/sms/template/create` and `POST /v1/sms/signature/create`, then reference the template id when sending.
- **Logistics SMS Suppression Cutover:** Sandbox/test numbers may work without it; production traffic will not.
