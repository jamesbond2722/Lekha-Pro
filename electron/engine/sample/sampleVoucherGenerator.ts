import { postVoucher } from '../postVoucher';

export function postSampleVouchers(db: any) {
  let vCount = 1;

  // 10 Sales invoices
  for (let i = 1; i <= 10; i++) {
    const isInter = i % 3 === 0;
    const basePaise = 2000000 + i * 500000;
    const taxPaise = Math.round(basePaise * 0.18);
    const totalPaise = basePaise + taxPaise;
    const customer = i % 2 === 0 ? 'led-cust-rajesh' : 'led-cust-priya';

    if (isInter) {
      postVoucher(db, {
        voucherType: 'Sales',
        voucherNumber: `SAL/26-27/${String(vCount++).padStart(4, '0')}`,
        date: `2026-04-${String(10 + i).padStart(2, '0')}`,
        narration: `Interstate sale invoice #${i}`,
        entries: [
          { ledgerId: 'led-cust-gujarat', amountPaise: totalPaise, type: 'Dr' },
          { ledgerId: 'led-sales-inter', amountPaise: basePaise, type: 'Cr' },
          { ledgerId: 'led-igst-out', amountPaise: taxPaise, type: 'Cr' },
        ],
      });
    } else {
      const halfTax = Math.floor(taxPaise / 2);
      postVoucher(db, {
        voucherType: 'Sales',
        voucherNumber: `SAL/26-27/${String(vCount++).padStart(4, '0')}`,
        date: `2026-04-${String(10 + i).padStart(2, '0')}`,
        narration: `Local GST sales invoice #${i}`,
        entries: [
          { ledgerId: customer, amountPaise: totalPaise, type: 'Dr' },
          { ledgerId: 'led-sales-local', amountPaise: basePaise, type: 'Cr' },
          { ledgerId: 'led-cgst-out', amountPaise: halfTax, type: 'Cr' },
          { ledgerId: 'led-sgst-out', amountPaise: taxPaise - halfTax, type: 'Cr' },
        ],
      });
    }
  }

  // 8 Purchases
  for (let i = 1; i <= 8; i++) {
    const basePaise = 1500000 + i * 400000;
    const halfTax = Math.round(basePaise * 0.09);
    const totalPaise = basePaise + halfTax * 2;
    postVoucher(db, {
      voucherType: 'Purchase',
      voucherNumber: `PUR/26-27/${String(vCount++).padStart(4, '0')}`,
      date: `2026-04-${String(5 + i).padStart(2, '0')}`,
      narration: `Inward supply invoice #${i}`,
      entries: [
        { ledgerId: 'led-purch-local', amountPaise: basePaise, type: 'Dr' },
        { ledgerId: 'led-cgst-in', amountPaise: halfTax, type: 'Dr' },
        { ledgerId: 'led-sgst-in', amountPaise: halfTax, type: 'Dr' },
        { ledgerId: 'led-supp-national', amountPaise: totalPaise, type: 'Cr' },
      ],
    });
  }

  // 6 Receipts
  for (let i = 1; i <= 6; i++) {
    const amt = 1500000 + i * 200000;
    postVoucher(db, {
      voucherType: 'Receipt',
      voucherNumber: `REC/26-27/${String(vCount++).padStart(4, '0')}`,
      date: `2026-05-${String(5 + i).padStart(2, '0')}`,
      narration: `Payment received from customer #${i}`,
      entries: [
        { ledgerId: 'led-bank-hdfc', amountPaise: amt, type: 'Dr' },
        { ledgerId: 'led-cust-rajesh', amountPaise: amt, type: 'Cr' },
      ],
    });
  }

  // 6 Payments to suppliers
  for (let i = 1; i <= 6; i++) {
    const amt = 1200000 + i * 150000;
    postVoucher(db, {
      voucherType: 'Payment',
      voucherNumber: `PAY/26-27/${String(vCount++).padStart(4, '0')}`,
      date: `2026-05-${String(10 + i).padStart(2, '0')}`,
      narration: `Payment to supplier via NEFT`,
      entries: [
        { ledgerId: 'led-supp-national', amountPaise: amt, type: 'Dr' },
        { ledgerId: 'led-bank-hdfc', amountPaise: amt, type: 'Cr' },
      ],
    });
  }

  // 8 Expenses
  const expenses = [
    { name: 'Office rent for April', led: 'led-exp-rent', amt: 2500000, bank: true },
    { name: 'Staff salary for April', led: 'led-exp-salary', amt: 4500000, bank: true },
    { name: 'Electricity bill', led: 'led-exp-electric', amt: 650000, bank: true },
    { name: 'Courier expenses', led: 'led-exp-courier', amt: 120000, bank: false },
    { name: 'Office rent for May', led: 'led-exp-rent', amt: 2500000, bank: true },
    { name: 'Staff salary for May', led: 'led-exp-salary', amt: 4500000, bank: true },
    { name: 'Electricity bill May', led: 'led-exp-electric', amt: 720000, bank: true },
    { name: 'HDFC Bank monthly folio charges', led: 'led-exp-bank', amt: 59000, bank: true },
  ];

  for (const exp of expenses) {
    postVoucher(db, {
      voucherType: 'Payment',
      voucherNumber: `PAY/26-27/${String(vCount++).padStart(4, '0')}`,
      date: '2026-05-20',
      narration: exp.name,
      entries: [
        { ledgerId: exp.led, amountPaise: exp.amt, type: 'Dr' },
        { ledgerId: exp.bank ? 'led-bank-hdfc' : 'led-cash', amountPaise: exp.amt, type: 'Cr' },
      ],
    });
  }

  // 3 Contra vouchers
  postVoucher(db, {
    voucherType: 'Contra',
    voucherNumber: `CON/26-27/${String(vCount++).padStart(4, '0')}`,
    date: '2026-04-15',
    narration: 'Cash deposited into HDFC Bank',
    entries: [
      { ledgerId: 'led-bank-hdfc', amountPaise: 500000, type: 'Dr' },
      { ledgerId: 'led-cash', amountPaise: 500000, type: 'Cr' },
    ],
  });
  postVoucher(db, {
    voucherType: 'Contra',
    voucherNumber: `CON/26-27/${String(vCount++).padStart(4, '0')}`,
    date: '2026-05-02',
    narration: 'Cash withdrawn for office petty expenses',
    entries: [
      { ledgerId: 'led-cash', amountPaise: 1000000, type: 'Dr' },
      { ledgerId: 'led-bank-hdfc', amountPaise: 1000000, type: 'Cr' },
    ],
  });
  postVoucher(db, {
    voucherType: 'Contra',
    voucherNumber: `CON/26-27/${String(vCount++).padStart(4, '0')}`,
    date: '2026-05-28',
    narration: 'Cash deposit end of month',
    entries: [
      { ledgerId: 'led-bank-hdfc', amountPaise: 800000, type: 'Dr' },
      { ledgerId: 'led-cash', amountPaise: 800000, type: 'Cr' },
    ],
  });

  // 3 Journal vouchers
  for (let j = 1; j <= 3; j++) {
    postVoucher(db, {
      voucherType: 'Journal',
      voucherNumber: `JRN/26-27/${String(vCount++).padStart(4, '0')}`,
      date: '2026-05-31',
      narration: `Monthly provision entry #${j}`,
      entries: [
        { ledgerId: 'led-exp-rent', amountPaise: 100000, type: 'Dr' },
        { ledgerId: 'led-supp-national', amountPaise: 100000, type: 'Cr' },
      ],
    });
  }

  // 2 GST payments
  for (let g = 1; g <= 2; g++) {
    postVoucher(db, {
      voucherType: 'Payment',
      voucherNumber: `PAY/26-27/${String(vCount++).padStart(4, '0')}`,
      date: '2026-05-20',
      narration: `GST challan payment month #${g}`,
      entries: [
        { ledgerId: 'led-cgst-out', amountPaise: 250000, type: 'Dr' },
        { ledgerId: 'led-bank-hdfc', amountPaise: 250000, type: 'Cr' },
      ],
    });
  }

  // 2 Credit / Debit notes
  postVoucher(db, {
    voucherType: 'Credit Note',
    voucherNumber: `CRN/26-27/${String(vCount++).padStart(4, '0')}`,
    date: '2026-05-25',
    narration: 'Sales return adjustment',
    entries: [
      { ledgerId: 'led-sales-local', amountPaise: 200000, type: 'Dr' },
      { ledgerId: 'led-cust-rajesh', amountPaise: 200000, type: 'Cr' },
    ],
  });
  postVoucher(db, {
    voucherType: 'Debit Note',
    voucherNumber: `DBN/26-27/${String(vCount++).padStart(4, '0')}`,
    date: '2026-05-26',
    narration: 'Purchase return adjustment',
    entries: [
      { ledgerId: 'led-supp-national', amountPaise: 150000, type: 'Dr' },
      { ledgerId: 'led-purch-local', amountPaise: 150000, type: 'Cr' },
    ],
  });
}
