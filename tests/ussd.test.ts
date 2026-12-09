import { describe, expect, it } from "vitest";
import { buildTicketUssdCode, buildTicketUssdHref, MOMO_USSD_BASE_CODE } from "@/lib/ussd";

describe("Ticket USSD code builder", () => {
  it("generates exact USSD codes for $25, $50, and $100 tickets", () => {
    expect(buildTicketUssdCode(2500)).toBe("*156*1*1*0888524042*25#");
    expect(buildTicketUssdCode(5000)).toBe("*156*1*1*0888524042*50#");
    expect(buildTicketUssdCode(10000)).toBe("*156*1*1*0888524042*100#");
  });

  it("supports multi-ticket quantities and base code fallback", () => {
    expect(buildTicketUssdCode(7500)).toBe("*156*1*1*0888524042*75#");
    expect(buildTicketUssdCode(0)).toBe(MOMO_USSD_BASE_CODE);
    expect(buildTicketUssdCode(undefined)).toBe("*156*1*1*0888524042#");
  });

  it("encodes trailing # as %23 in tel: links", () => {
    expect(buildTicketUssdHref(2500)).toBe("tel:*156*1*1*0888524042*25%23");
    expect(buildTicketUssdHref(5000)).toBe("tel:*156*1*1*0888524042*50%23");
    expect(buildTicketUssdHref(10000)).toBe("tel:*156*1*1*0888524042*100%23");
  });
});
