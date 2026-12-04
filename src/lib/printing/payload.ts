import type { OrderItemRow, OrderRow } from "@/lib/orders";
import type { SiteSettings } from "@/lib/settings-schema";
import type { ReceiptData, TicketData } from "./layout";

export type PrintPayload = { ticket: TicketData; receipt: ReceiptData };

/** Everything a device needs to print an order's kitchen ticket and receipt, with no secrets (no tracking token). */
export function printPayload(order: OrderRow, items: OrderItemRow[], settings: Pick<SiteSettings, "brand" | "contact" | "billing">): PrintPayload {
  const { brand, contact, billing } = settings;
  return {
    ticket: {
      number: order.number,
      createdAt: order.createdAt.toISOString(),
      scheduledFor: order.scheduledFor?.toISOString() ?? null,
      fulfilment: order.fulfilment,
      tableLabel: order.tableLabel,
      source: order.source,
      customerName: order.customerName,
      phone: order.phone,
      address: order.address,
      zoneName: order.zoneName,
      notes: order.notes,
      takenBy: order.takenBy,
      items: items.map((i) => ({ name: i.name, variant: i.variant, quantity: i.quantity })),
    },
    receipt: {
      shop: {
        name: brand.name,
        legalName: billing.legalName,
        address: contact.address,
        phones: contact.phones,
        pan: billing.pan,
        vatRegistered: billing.vatRegistered,
        vatRate: billing.vatRate,
        footer: billing.receiptFooter,
      },
      order: {
        number: order.number,
        billNumber: order.billNumber,
        status: order.status,
        source: order.source,
        fulfilment: order.fulfilment,
        tableLabel: order.tableLabel,
        customerName: order.customerName,
        phone: order.phone,
        takenBy: order.takenBy,
        createdAt: order.createdAt.toISOString(),
        paidAt: order.paidAt?.toISOString() ?? null,
        paymentStatus: order.paymentStatus,
        paymentMethod: order.paymentMethod,
        subtotal: order.subtotal,
        deliveryFee: order.deliveryFee,
        discount: order.discount,
        couponCode: order.couponCode,
        total: order.total,
        amountTendered: order.amountTendered,
        cancelReason: order.cancelReason,
      },
      items: items.map((i) => ({ name: i.name, variant: i.variant, quantity: i.quantity, unitPrice: i.unitPrice, lineTotal: i.lineTotal })),
    },
  };
}
