// Future integrations only. Nothing here sends messages or takes payments in this phase.
export const templates = {
  newOrder: "Order {ref} received",
  confirmed: "Order {ref} confirmed",
  ready: "Order {ref} ready for pickup",
  completed: "Order {ref} completed",
  enquiry: "Enquiry {ref} received",
  quote: "Quotation {ref} prepared",
  booking: "Event {ref} confirmed",
};
export class PaymentService {
  async createPayment(order) {
    throw Error("Payments are not integrated");
  }
}
export class NotificationService {
  async send(event, recipient, values) {
    throw Error("Messaging is not integrated");
  }
}
