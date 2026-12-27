# titip.in: cart, checkout, buying and tracking

Prototype: no backend. Everything is in this browser's localStorage, so the traveller sees only orders placed in the same browser. Payment is fake.

Money is whole rupiah: the item form refuses fractions, and any older fractional price is rounded when ordered. "Sold-out lines" never count towards allowance or luggage weight.

## Traveller input limits
- L1. Item name up to 100 characters; city and country up to 80; up to 20 sizes of up to 20 characters; up to 200 items per trip. Anything within these limits gives a share link that opens.

## Cart (/jastip/cart)
- C1. Lists chosen items grouped by trip; each trip is checked out separately.
- C2. Quantity can be changed and a line removed. Quantity 0 removes the line.
- C3. Per item and customer, units in the cart (all sizes) plus units already ordered must be <= maxQty.
- C4. Items that were removed or hidden, unknown sizes, and closed trips block checkout and say why.

## Price breakdown
- P1. Item total = sum of price x qty. Jastip fee = sum of fee x qty.
- P2. Estimated duty = round(item total x 0.20). The fee is not dutiable. (Placeholder rate.)
- P3. Delivery = Rp20.000 per started kg of the order, minimum 1 kg. (Placeholder rate.) So 1000 g = 20.000 and 1001 g = 40.000.
- P4. Service fee = round((item total + jastip fee) x 0.02). Duty and delivery are not included in its base.
- P5. Total = items + fee + duty + delivery + service fee. An empty order is 0 everywhere.

## Delivery details (all required, surrounding spaces ignored)
- D1. Name 2 to 80 characters. City 2 to 80. Address 10 to 200.
- D2. Phone: 8 to 15 digits, optional leading +; spaces and dashes are ignored; nothing else.
- D3. Postal code: exactly 5 digits.

## Checkout and fake payment
- F1. Methods: bank transfer, QRIS, e-wallet. No card, account or PIN fields anywhere.
- F2. The customer can simulate success or failure. Failure creates no order and keeps the cart.
- F3. Orders are accepted through the end of the deadline day (local time); from 00:00 the next day they are refused, checked at the moment of payment.
- F4. The order's weight plus weight already booked on the trip must be <= kgLimit (equal is allowed).
- F5. Success creates exactly one order (status paid), snapshots names, sizes, prices and totals, and removes that trip's lines from the cart. Paying twice must not create two orders.

## Order confirmation (/jastip/orders/[orderId])
- O1. After paying, shows the order number, items, delivery details and price breakdown. Orders are listed at /jastip/orders.

## Buying (/jastip/trips/[id]/orders, traveller)
- B1. Lists incoming orders for the trip.
- B2. Combined shopping list: same item and size are added up across orders, e.g. "3 x white shirt, size M". Different sizes are separate. Pending, bought and sold-out are separate rows.
- B3. Marking a pending row bought requires a receipt photo and applies to every pending unit in that row. Orders placed later start as pending.
- B4. Marking a row sold out refunds it. Bought and sold-out are final.
- B5. Refund: sold-out item price + fee + the duty on them (duty paid minus duty on what remains) + the service fee on them (worked out the same way). Delivery is refunded only if every line of the order is sold out, in which case the refund equals the total and the order is cancelled.

## Tracking
- T1. Status order: paid, purchasing, in transit, arrived, shipped to customer, received.
- T2. The traveller advances one step at a time, up to shipped. Buying or selling out a line moves a paid order to purchasing.
- T3. An order cannot go to in transit while any line is still pending.
- T4. Only the customer confirms receipt, only when shipped, once.
- T5. A cancelled order cannot change.
- T6. The customer sees a timeline of all steps with the date of each completed one.
