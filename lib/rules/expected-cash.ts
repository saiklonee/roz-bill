/** All cash that went into or out of the drawer in one shop day, in paise. */
export interface DayCash {
  openingPaise: number;
  /** From bills that were paid in cash. UPI and udhaar never reach the drawer. */
  billsPaise: number;
  /** Udhaar that customers paid back in cash. */
  udhaarPaise: number;
  inPaise: number;
  outPaise: number;
  /** Given back for bills that were cancelled. */
  refundsPaise: number;
}

/** What should be in the drawer. The difference is what was counted, less this. */
export const expectedCash = (cash: DayCash) =>
  cash.openingPaise +
  cash.billsPaise +
  cash.udhaarPaise +
  cash.inPaise -
  cash.outPaise -
  cash.refundsPaise;
